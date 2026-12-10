import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { getMyVideos } from '@/services/youtube'
import { youtubeAccess } from '@/lib/youtube-access'
import { fail, ok, parseQuery, rateLimit, serverError } from '@/lib/api-helpers'
import { VideosQuery } from '@/schemas/api'
import type { YouTubeVideo } from '@/types'

/** The signed-in creator's latest uploads with their statistics. */
export async function GET(request: NextRequest) {
  // Read the request before the try: this is what tells Next 16 not to prerender this route, and the catch must not swallow it
  const query = parseQuery(request, VideosQuery)
  try {
    const session = await auth()
    if (isDemoMode()) return ok<YouTubeVideo[]>(await getMyVideos())
    if (!session?.user) return fail('Unauthorized', 401)
    if (query.error) return query.error

    const access = youtubeAccess(session)
    if (access.problem) return fail(access.problem.message, access.problem.status)
    const limited = rateLimit(request, 'read', session?.user?.id)
    if (limited) return limited

    return ok<YouTubeVideo[]>(await getMyVideos(access.token, query.data.maxResults))
  } catch (err) {
    return serverError('GET /api/videos', err)
  }
}
