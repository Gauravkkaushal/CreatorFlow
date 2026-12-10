import { NextRequest } from 'next/server'
import mongoose from 'mongoose'
import { auth } from '@/lib/auth'
import { isDemoMode, DEMO_COMMENTS, DEMO_TOPICS, DEMO_VIDEOS } from '@/lib/demo-mode'
import connectDB from '@/lib/mongodb'
import AudienceAnalysis from '@/models/AudienceAnalysis'
import { getMyChannel, getMyVideos, getMyVideoComments } from '@/services/youtube'
import { analyzeComments } from '@/services/ai'
import { youtubeAccess } from '@/lib/youtube-access'
import { fail, ok, rateLimit, serverError } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'

// 5 videos x 50 comments stays under the AI service's 300-comment cap and costs 7 YouTube quota units
const VIDEOS_TO_SCAN = 5
const COMMENTS_PER_VIDEO = 50

interface SyncResult {
  videosScanned: number
  commentsAnalyzed: number
  topicsFound: number
  isDemo: boolean
  message: string
}

/**
 * One sync per user at a time. A double click (or two tabs) would otherwise pay for the
 * same YouTube reads and the same large AI call twice and save two analyses.
 * In-process only: with several instances, move sync to a queue (see ARCHITECTURE.md).
 */
const syncing = new Set<string>()

/** Fetch recent comments from the signed-in user's channel, analyze them with AI and save the result. */
export async function POST(request: NextRequest) {
  let lockedUser: string | null = null
  try {
    const session = await auth()
    if (!session?.user) return fail('Unauthorized', 401)

    if (isDemoMode()) {
      return ok<SyncResult>({
        videosScanned: DEMO_VIDEOS.length,
        commentsAnalyzed: DEMO_COMMENTS.length,
        topicsFound: DEMO_TOPICS.length,
        isDemo: true,
        message: 'Demo channel synced',
      })
    }

    const access = youtubeAccess(session)
    if (access.problem) return fail(access.problem.message, access.problem.status)
    const token = access.token
    if (!process.env.MONGODB_URI) return fail('MONGODB_URI is empty in .env. Add your MongoDB connection string and restart the server.', 500)
    if (!process.env.GEMINI_API_KEY) return fail('GEMINI_API_KEY is empty in .env. Add your Gemini API key and restart the server.', 500)
    if (!mongoose.isValidObjectId(session.user.id)) {
      return fail('Your account is not linked to the database yet. Make sure MONGODB_URI is set, then sign out and sign in again.', 400)
    }
    if (syncing.has(session.user.id)) return fail('A sync is already running for your channel. It usually takes under a minute.', 409)
    const limited = rateLimit(request, 'sync', session.user.id)
    if (limited) return limited
    syncing.add(session.user.id)
    lockedUser = session.user.id

    const startedAt = new Date()
    const [channel, videos] = await Promise.all([getMyChannel(token), getMyVideos(token, VIDEOS_TO_SCAN)])
    if (!channel) return fail('This Google account has no YouTube channel. Sign in with the account (or Brand Account) that owns your channel.', 404)

    const comments = (await Promise.all(videos.map((v) => getMyVideoComments(token, v.id, COMMENTS_PER_VIDEO)))).flat()
    if (comments.length === 0) {
      return fail('Your latest videos have no comments to analyze yet.', 422)
    }

    // Connect before the AI call, so an unreachable database does not waste it
    if (!(await connectDB())) return fail('MONGODB_URI is not set, so the analysis cannot be saved.', 500)
    const result = await analyzeComments(comments, `${channel.channelTitle} (latest ${videos.length} videos)`)
    await AudienceAnalysis.create({
      userId: session.user.id,
      channelId: channel.channelId,
      status: 'completed',
      commentsAnalyzed: comments.length,
      totalComments: comments.length,
      topics: result.topics,
      startedAt,
      completedAt: new Date(),
      isDemo: false,
    })

    logger.info('channel synced', {
      route: 'POST /api/channel/sync',
      videos: videos.length,
      comments: comments.length,
      topics: result.topics.length,
      durationMs: Date.now() - startedAt.getTime(),
    })
    return ok<SyncResult>({
      videosScanned: videos.length,
      commentsAnalyzed: comments.length,
      topicsFound: result.topics.length,
      isDemo: false,
      message: `Analyzed ${comments.length} comments from ${videos.length} videos and found ${result.topics.length} topics`,
    })
  } catch (err) {
    return serverError('POST /api/channel/sync', err)
  } finally {
    if (lockedUser) syncing.delete(lockedUser)
  }
}
