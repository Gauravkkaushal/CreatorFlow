import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode, DEMO_TOPICS, DEMO_COMMENTS } from '@/lib/demo-mode'
import { getLatestAnalysis } from '@/lib/analysis'
import { fail, ok, parseQuery, serverError } from '@/lib/api-helpers'
import { InsightsQuery } from '@/schemas/api'
import type { AudienceTopicOutput } from '@/schemas'

export interface LiveInsights {
  topics: (AudienceTopicOutput & { _id: string })[]
  totalComments: number
  analyzedAt: string
  isDemo: false
}


interface InsightResponse {
  topics: typeof DEMO_TOPICS
  sentimentSummary: {
    positive: number
    neutral: number
    negative: number
  }
  topQuestions: string[]
  totalComments: number
  isDemo: boolean
}

export async function GET(request: NextRequest) {
  // Read the request before the try: this is what tells Next 16 not to prerender this route, and the catch must not swallow it
  const query = parseQuery(request, InsightsQuery)
  try {
    const session = await auth()
    if (!session?.user) return fail('Unauthorized', 401)

    const videoId = query.data?.videoId

    if (isDemoMode()) {
      // Return demo insight data
      const filteredComments = videoId
        ? DEMO_COMMENTS.filter((c) => c.videoId === videoId)
        : DEMO_COMMENTS

      const allQuestions = DEMO_TOPICS.flatMap((t) => t.commonQuestions)

      const insightData: InsightResponse = {
        topics: DEMO_TOPICS,
        sentimentSummary: { positive: 62, neutral: 24, negative: 14 },
        topQuestions: allQuestions.slice(0, 5),
        totalComments: filteredComments.length || DEMO_COMMENTS.length,
        isDemo: true,
      }

      return ok<InsightResponse>(insightData, { message: 'Demo insights returned' })
    }

    const latest = await getLatestAnalysis(session.user.id)
    // data: null (not 404) so the page can show its "analyze your comments" state
    return ok<LiveInsights | null>(
      latest && {
        topics: latest.topics as unknown as LiveInsights['topics'],
        totalComments: latest.totalComments,
        analyzedAt: (latest.completedAt ?? latest.createdAt).toISOString(),
        isDemo: false,
      }
    )
  } catch (err) {
    return serverError('GET /api/audience/insights', err)
  }
}
