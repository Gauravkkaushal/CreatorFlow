import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { DEMO_INBOX, DEMO_LIBRARY } from '@/lib/demo-creator'
import { fail, ok, serverError } from '@/lib/api-helpers'
import { getMyVideoComments, getMyVideos } from '@/services/youtube'
import type { InboxComment } from '@/lib/comments'

const VIDEOS_TO_SCAN = 5
const COMMENTS_PER_VIDEO = 50

interface InboxData {
  comments: InboxComment[]
  videos: { id: string; title: string }[]
}

/** Latest top-level comments on the signed-in creator's recent videos. */
export async function GET(request: NextRequest) {
  // Reading the request marks this route dynamic, so the demo response is never baked into a live build
  const scan = Math.min(Math.max(Number(new URL(request.url).searchParams.get('videos')) || VIDEOS_TO_SCAN, 1), 10)
  try {
    if (isDemoMode()) {
      return ok<InboxData>({ comments: DEMO_INBOX, videos: DEMO_LIBRARY.map(({ id, title }) => ({ id, title })) })
    }
    const session = await auth()
    if (!session?.user) return fail('Unauthorized', 401)
    const token = session.error ? undefined : session.accessToken
    if (!token) return fail('Your YouTube access has expired. Please sign in again.', 401)

    const videos = await getMyVideos(token, scan)
    const comments = (await Promise.all(videos.map((v) => getMyVideoComments(token, v.id, COMMENTS_PER_VIDEO)))).flat()
    return ok<InboxData>({
      comments: comments.map(({ id, videoId, text, authorName, likeCount, publishedAt }) => ({ id, videoId, text, authorName, likeCount, publishedAt })),
      videos: videos.map(({ id, title }) => ({ id, title })),
    })
  } catch (err) {
    return serverError('GET /api/comments', err)
  }
}
