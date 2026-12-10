import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { fail, ok, parseBody, rateLimit, serverError } from '@/lib/api-helpers'
import { RepurposeBody } from '@/schemas/api'
import { repurposeVideo } from '@/services/ai'
import { writingStyle } from '@/lib/writing-style'

/** Shorts ideas, a community post and social captions from one video. Usable without sign-in in demo mode. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user && !isDemoMode()) return fail('Unauthorized', 401)
    const limited = rateLimit(request, 'ai', session?.user?.id)
    if (limited) return limited

    const { data, error } = await parseBody(request, RepurposeBody)
    if (error) return error

    return ok(await repurposeVideo(data, await writingStyle(session?.user?.id)))
  } catch (err) {
    return serverError('POST /api/ai/repurpose', err)
  }
}
