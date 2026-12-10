import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { fail, ok, parseBody, rateLimit, serverError } from '@/lib/api-helpers'
import { TitleIdeasBody } from '@/schemas/api'
import { generateTitleIdeas } from '@/services/ai'
import { writingStyle } from '@/lib/writing-style'

/** Ten title ideas for a topic. Usable without sign-in in demo mode. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user && !isDemoMode()) return fail('Unauthorized', 401)
    const limited = rateLimit(request, 'ai', session?.user?.id)
    if (limited) return limited

    const { data, error } = await parseBody(request, TitleIdeasBody)
    if (error) return error

    const titles = await generateTitleIdeas(data.topic, data.keyword, data.language, await writingStyle(session?.user?.id))
    return ok({ titles })
  } catch (err) {
    return serverError('POST /api/ai/titles', err)
  }
}
