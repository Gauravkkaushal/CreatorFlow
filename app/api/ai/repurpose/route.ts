import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { fail, ok, readJson, serverError, str } from '@/lib/api-helpers'
import { repurposeVideo } from '@/services/ai'

const strings = (value: unknown, max: number) =>
  Array.isArray(value) ? value.map((v) => str(v, 300)).filter(Boolean).slice(0, max) : []

/** Shorts ideas, a community post and social captions from one video. Usable without sign-in in demo mode. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user && !isDemoMode()) return fail('Unauthorized', 401)

    const body = await readJson(request)
    const title = str(body?.title, 200)
    if (!title) return fail('title is required', 400)

    const result = await repurposeVideo({
      title,
      description: str(body?.description, 3000) || undefined,
      questions: strings(body?.questions, 5),
      keywords: strings(body?.keywords, 10),
    })
    return ok(result)
  } catch (err) {
    return serverError('POST /api/ai/repurpose', err)
  }
}
