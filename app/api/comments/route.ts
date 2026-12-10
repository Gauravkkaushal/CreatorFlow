import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { DEMO_INBOX, DEMO_LIBRARY } from '@/lib/demo-creator'
import { youtubeAccess } from '@/lib/youtube-access'
import { fail, ok, parseQuery, rateLimit, serverError } from '@/lib/api-helpers'
import { CommentsQuery } from '@/schemas/api'
import { getMyVideoComments, getMyVideos } from '@/services/youtube'
import type { InboxComment } from '@/lib/comments'

const COMMENTS_PER_VIDEO = 50

interface InboxData {
  comments: InboxComment[]
  videos: { id: string; title: string }[]
}

/** Latest top-level comments on the signed-in creator's recent videos. */
export async function GET(request: NextRequest) {
  // Reading the request marks this route dynamic, so the demo response is never baked into a live build
  const query = parseQuery(request, CommentsQuery)
  try {
    if (isDemoMode()) {
      return ok<InboxData>({ comments: DEMO_INBOX, videos: DEMO_LIBRARY.map(({ id, title }) => ({ id, title })) })
    }
    if (query.error) return query.error
    const session = await auth()
    const access = youtubeAccess(session)
    if (access.problem) return fail(access.problem.message, access.problem.status)
    const limited = rateLimit(request, 'read', session?.user?.id)
    if (limited) return limited
    const token = access.token

    const videos = await getMyVideos(token, query.data.videos)
    const comments = (await Promise.all(videos.map((v) => getMyVideoComments(token, v.id, COMMENTS_PER_VIDEO, 'time')))).flat()
    return ok<InboxData>({
      comments: comments.map(({ id, videoId, text, authorName, likeCount, publishedAt }) => ({ id, videoId, text, authorName, likeCount, publishedAt })),
      videos: videos.map(({ id, title }) => ({ id, title })),
    })
  } catch (err) {
    return serverError('GET /api/comments', err)
  }
}
