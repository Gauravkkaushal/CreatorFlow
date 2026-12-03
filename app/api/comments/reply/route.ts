import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { youtubeAccess } from '@/lib/youtube-access'
import { fail, ok, parseBody, rateLimit, serverError } from '@/lib/api-helpers'
import { PostReplyBody } from '@/schemas/api'
import { replyToComment } from '@/services/youtube'

/** Post a reply on YouTube as the signed-in channel. Each reply costs 50 quota units. */
export async function POST(request: NextRequest) {
  try {
    if (isDemoMode()) return fail('Posting replies is turned off in demo mode. Copy the reply instead.', 400)
    const session = await auth()
    const access = youtubeAccess(session)
    if (access.problem) return fail(access.problem.message, access.problem.status)
    const limited = rateLimit(request, 'youtubeWrite', session?.user?.id)
    if (limited) return limited

    const { data, error } = await parseBody(request, PostReplyBody)
    if (error) return error

    return ok(await replyToComment(access.token, data.parentId, data.text))
  } catch (err) {
    return serverError('POST /api/comments/reply', err)
  }
}
