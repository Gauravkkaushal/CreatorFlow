import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { fail, ok, parseBody, rateLimit, serverError } from '@/lib/api-helpers'
import { GenerateIdeasBody } from '@/schemas/api'
import { generateContentIdeas } from '@/services/ai'
import { writingStyle } from '@/lib/writing-style'
import type { AIContentIdeaOutput } from '@/types'

/** Content ideas for a topic the creator types in. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) return fail('Unauthorized', 401)
    const limited = rateLimit(request, 'ai', session.user.id)
    if (limited) return limited

    const { data, error } = await parseBody(request, GenerateIdeasBody)
    if (error) return error
    const { topic, tone, targetAudience, format, channelContext } = data

    // The AI service works on audience topics; build one from the prompt
    const topicObj = {
      name: topic.slice(0, 100),
      summary: `Audience is requesting content about: ${topic}`,
      commentCount: 1,
      representativeComments: [`I would love a video about ${topic}`],
      commonQuestions: [`What is ${topic}?`, `How do I get started with ${topic}?`, `What are best practices for ${topic}?`],
      painPoints: [`Understanding ${topic} from scratch`],
      suggestedIdeas: [`Complete guide to ${topic}`],
      priorityScore: 80,
      scoreExplanation: 'Generated from direct user prompt',
    }

    const context = [
      channelContext,
      tone && `Tone: ${tone}`,
      targetAudience && `Target audience: ${targetAudience}`,
      format && `Preferred format: ${format}`,
      await writingStyle(session.user.id),
    ]
      .filter(Boolean)
      .join('. ')

    const ideas: AIContentIdeaOutput[] = await generateContentIdeas(topicObj, context || undefined)
    return ok(ideas, { message: `Generated ${ideas.length} content idea(s)` })
  } catch (err) {
    return serverError('POST /api/ai/generate-ideas', err)
  }
}
