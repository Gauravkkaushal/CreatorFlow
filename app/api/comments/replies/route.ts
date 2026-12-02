import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { fail, ok, readJson, serverError, str } from '@/lib/api-helpers'
import { suggestCommentReplies } from '@/services/ai'

/** Three AI reply drafts for one comment. Usable without sign-in in demo mode. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user && !isDemoMode()) return fail('Unauthorized', 401)

    const body = await readJson(request)
    const comment = str(body?.comment, 2000)
    if (!comment) return fail('comment is required', 400)

    const replies = await suggestCommentReplies(comment, str(body?.videoTitle, 200) || undefined, str(body?.authorName, 80) || undefined)
    return ok({ replies })
  } catch (err) {
    return serverError('POST /api/comments/replies', err)
  }
}
