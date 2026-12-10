import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode, DEMO_VIDEOS } from '@/lib/demo-mode'
import { fail, ok, parseBody, rateLimit, serverError } from '@/lib/api-helpers'
import { OptimizeVideoBody } from '@/schemas/api'
import { generateContentIdeas } from '@/services/ai'
import { writingStyle } from '@/lib/writing-style'

interface SEOOptimizationResult {
  titles: string[]
  tags: string[]
  description: string
  thumbnailConcepts: string[]
  isDemo: boolean
}

/** AI title, tag, description and thumbnail suggestions for one video. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) return fail('Unauthorized', 401)
    const limited = rateLimit(request, 'ai', session.user.id)
    if (limited) return limited

    const { data, error } = await parseBody(request, OptimizeVideoBody)
    if (error) return error
    const { videoId, title, currentDescription, currentTags } = data

    const videoTitle =
      title ?? (isDemoMode() ? DEMO_VIDEOS.find((v) => v.id === videoId)?.title : undefined) ?? 'YouTube Video'

    const ideas = await generateContentIdeas({
      name: videoTitle,
      summary: `Optimize SEO for video: ${videoTitle}`,
      commentCount: 0,
      representativeComments: [],
      commonQuestions: [`How to ${videoTitle}?`, `What is ${videoTitle}?`],
      painPoints: [],
      suggestedIdeas: [videoTitle],
      priorityScore: 85,
      scoreExplanation: 'User-requested optimization',
    }, undefined, await writingStyle(session.user.id))
    const firstIdea = ideas[0]

    const titles = firstIdea
      ? [firstIdea.title, ...firstIdea.titleSuggestions].slice(0, 4)
      : [
          `${videoTitle} (Complete Guide ${new Date().getFullYear()})`,
          `How to Master ${videoTitle}`,
          `${videoTitle} Tutorial for Beginners`,
          `${videoTitle} — Everything You Need to Know`,
        ]

    return ok<SEOOptimizationResult>({
      titles,
      tags: firstIdea?.tags ?? (currentTags.length ? currentTags : ['tutorial', 'programming', 'webdev']),
      description: firstIdea?.description ?? currentDescription ?? `Watch this comprehensive video about ${videoTitle}.`,
      thumbnailConcepts: [
        `Bold text "${videoTitle.split(' ').slice(0, 3).join(' ')}" on dark gradient background with code snippet`,
        'Split screen: terminal output left + result/UI right, neon accent color overlay',
        'Presenter face (bottom left), large title card, red "TUTORIAL" badge in corner',
      ],
      isDemo: isDemoMode(),
    })
  } catch (err) {
    return serverError('POST /api/videos/optimize', err)
  }
}
