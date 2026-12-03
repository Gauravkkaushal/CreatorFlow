import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode } from '@/lib/demo-mode'
import { DEMO_COMPETITORS, type CompetitorChannel } from '@/lib/demo-creator'
import { youtubeAccess } from '@/lib/youtube-access'
import { fail, ok, serverError } from '@/lib/api-helpers'
import { parseChannelInput } from '@/lib/competitors'
import { getPublicChannelWithVideos } from '@/services/youtube'

/** A public channel and its latest uploads, looked up by @handle, URL or channel ID. */
export async function GET(request: NextRequest) {
  const input = new URL(request.url).searchParams.get('channel') ?? ''
  try {
    const ref = parseChannelInput(input)
    if (!ref) return fail('Enter a channel @handle, link or ID', 400)

    if (isDemoMode()) {
      const match = DEMO_COMPETITORS.find((c) => c.handle.toLowerCase() === ref.value.toLowerCase() || c.channelId === ref.value)
      return match ? ok<CompetitorChannel>(match) : fail('Demo mode only has the sample channels. Connect YouTube to track any channel.', 404)
    }

    const session = await auth()
    if (!session?.user) return fail('Unauthorized', 401)
    // Public channel data: an expired sign-in can still fall back to YOUTUBE_API_KEY
    const { token, problem } = youtubeAccess(session)
    if (problem && !process.env.YOUTUBE_API_KEY) return fail(problem.message, problem.status)

    const result = await getPublicChannelWithVideos(ref, token ?? undefined, 20)
    if (!result) return fail(`No channel found for ${ref.value}`, 404)
    return ok<CompetitorChannel>({
      channelId: result.channel.channelId,
      channelTitle: result.channel.channelTitle,
      handle: result.handle ?? ref.value,
      subscriberCount: result.channel.subscriberCount,
      videos: result.videos,
    })
  } catch (err) {
    return serverError('GET /api/competitors', err)
  }
}
