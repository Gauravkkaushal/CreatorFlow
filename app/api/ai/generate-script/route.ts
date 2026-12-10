import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { fail, ok, parseBody, rateLimit, serverError } from '@/lib/api-helpers'
import { GenerateScriptBody } from '@/schemas/api'
import { generateVideoOutline, generateVideoDescription } from '@/services/ai'
import { writingStyle } from '@/lib/writing-style'

interface GenerateScriptResult {
  outline: string[]
  description: string
  hook: string
  cta: string
}

const CTA = {
  english: 'If you found this helpful, smash the like button and subscribe for more content! Drop your questions in the comments below.',
  hinglish: 'Video helpful lagi ho to like karein aur aise hi content ke liye subscribe zaroor karein. Apne questions comments mein drop kijiye!',
} as const

/** Outline, hook, description and call to action for a video title. Usable without sign-in in demo mode. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    // Demo mode is intentionally usable without a Google sign-in so visitors
    // can try the writing workflow. Live mode still requires an account.
    if (!session?.user && !isDemoMode()) return fail('Unauthorized', 401)
    const limited = rateLimit(request, 'ai', session?.user?.id)
    if (limited) return limited

    const { data, error } = await parseBody(request, GenerateScriptBody)
    if (error) return error
    const { title, topic, keywords, language } = data

    const topicObj = {
      name: title,
      summary: topic ? `Video about: ${topic}` : `Video about: ${title}`,
      commentCount: 0,
      representativeComments: [],
      commonQuestions: [],
      painPoints: [],
      suggestedIdeas: [],
      priorityScore: 70,
      scoreExplanation: 'User-provided title',
    }

    const style = await writingStyle(session?.user?.id)
    const [outline, description] = await Promise.all([
      generateVideoOutline(title, topicObj, language, style),
      generateVideoDescription(title, [], keywords, language, style),
    ])

    return ok<GenerateScriptResult>({
      outline,
      description,
      hook: outline[0] ?? `In this video, we'll cover everything about ${title}.`,
      cta: CTA[language],
    })
  } catch (err) {
    return serverError('POST /api/ai/generate-script', err)
  }
}
