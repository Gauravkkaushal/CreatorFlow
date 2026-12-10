import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { fail, ok, parseQuery, rateLimit, serverError } from '@/lib/api-helpers'
import { youtubeAccess } from '@/lib/youtube-access'
import { AnalyticsQuery, VideoIdSchema } from '@/schemas/api'
import { getVideoAnalytics, type VideoAnalytics } from '@/services/youtube'

/** Real YouTube Analytics for one of the signed-in creator's own videos. Live mode only. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const query = parseQuery(request, AnalyticsQuery)
  const { id } = await params
  try {
    if (isDemoMode()) return fail('Demo mode shows sample analytics in the page itself.', 400)
    if (!VideoIdSchema.safeParse(id).success) return fail('Invalid video id', 400)
    if (query.error) return query.error

    const session = await auth()
    const access = youtubeAccess(session)
    if (access.problem) return fail(access.problem.message, access.problem.status)
    const limited = rateLimit(request, 'read', session?.user?.id)
    if (limited) return limited

    return ok<VideoAnalytics>(await getVideoAnalytics(access.token, id, query.data.publishedAt))
  } catch (err) {
    return serverError('GET /api/videos/[id]/analytics', err)
  }
}
