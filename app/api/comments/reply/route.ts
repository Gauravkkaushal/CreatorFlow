import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { fail, ok, readJson, serverError, str } from '@/lib/api-helpers'
import { replyToComment } from '@/services/youtube'

/** Post a reply on YouTube as the signed-in channel. */
export async function POST(request: NextRequest) {
  try {
    if (isDemoMode()) return fail('Posting replies is turned off in demo mode. Copy the reply instead.', 400)
    const session = await auth()
    if (!session?.user) return fail('Unauthorized', 401)
    const token = session.error ? undefined : session.accessToken
    if (!token) return fail('Your YouTube access has expired. Please sign in again.', 401)

    const body = await readJson(request)
    const parentId = str(body?.parentId, 200)
    const text = str(body?.text, 10000)
    if (!parentId || !text) return fail('parentId and text are required', 400)

    return ok(await replyToComment(token, parentId, text))
  } catch (err) {
    return serverError('POST /api/comments/reply', err)
  }
}
