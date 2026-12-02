import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { fail, ok, readJson, serverError, str } from '@/lib/api-helpers'
import { generateTitleIdeas } from '@/services/ai'

/** Ten title ideas for a topic. Usable without sign-in in demo mode. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user && !isDemoMode()) return fail('Unauthorized', 401)

    const body = await readJson(request)
    const topic = str(body?.topic, 200)
    const language = body?.language ?? 'english'
    if (!topic) return fail('topic is required', 400)
    if (language !== 'english' && language !== 'hinglish') return fail('language must be english or hinglish', 400)

    const titles = await generateTitleIdeas(topic, str(body?.keyword, 80) || undefined, language)
    return ok({ titles })
  } catch (err) {
    return serverError('POST /api/ai/titles', err)
  }
}
