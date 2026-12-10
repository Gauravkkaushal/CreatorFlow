import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { fail, ok, parseBody, rateLimit, serverError } from '@/lib/api-helpers'
import { ReplyDraftsBody } from '@/schemas/api'
import { suggestCommentReplies } from '@/services/ai'
import { writingStyle } from '@/lib/writing-style'

/** Three AI reply drafts for one comment. Usable without sign-in in demo mode. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user && !isDemoMode()) return fail('Unauthorized', 401)
    const limited = rateLimit(request, 'ai', session?.user?.id)
    if (limited) return limited

    const { data, error } = await parseBody(request, ReplyDraftsBody)
    if (error) return error

    const context = [data.videoTitle, await writingStyle(session?.user?.id)].filter(Boolean).join('. ')
    const replies = await suggestCommentReplies(data.comment, context || undefined, data.authorName)
    return ok({ replies })
  } catch (err) {
    return serverError('POST /api/comments/replies', err)
  }
}
