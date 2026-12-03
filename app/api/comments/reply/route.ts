import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { youtubeAccess } from '@/lib/youtube-access'
import { fail, ok, readJson, serverError, str } from '@/lib/api-helpers'
import { replyToComment } from '@/services/youtube'

/** Post a reply on YouTube as the signed-in channel. */
export async function POST(request: NextRequest) {
  try {
    if (isDemoMode()) return fail('Posting replies is turned off in demo mode. Copy the reply instead.', 400)
    const session = await auth()
    const access = youtubeAccess(session)
    if (access.problem) return fail(access.problem.message, access.problem.status)
    const token = access.token

    const body = await readJson(request)
    const parentId = str(body?.parentId, 200)
    const text = str(body?.text, 10000)
    if (!parentId || !text) return fail('parentId and text are required', 400)

    return ok(await replyToComment(token, parentId, text))
  } catch (err) {
    return serverError('POST /api/comments/reply', err)
  }
}
