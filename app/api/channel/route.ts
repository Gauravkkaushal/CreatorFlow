import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode, DEMO_CHANNEL } from '@/lib/demo-mode'
import { getMyChannel, getChannelInfo } from '@/services/youtube'
import { youtubeAccess } from '@/lib/youtube-access'
import { fail, readJson, serverError, str } from '@/lib/api-helpers'
import type { ApiResponse } from '@/types'

/** The signed-in user's own channel. data: null means this Google account has no channel. */
export async function GET(request: NextRequest) {
  const channelId = new URL(request.url).searchParams.get('channelId')
  try {
    if (isDemoMode()) {
      return NextResponse.json<ApiResponse>({ success: true, data: DEMO_CHANNEL, message: 'Demo channel active' })
    }

    const session = await auth()
    if (!session?.user) return fail('Unauthorized', 401)
    const access = youtubeAccess(session)
    if (access.problem) return fail(access.problem.message, access.problem.status)
    const token = access.token

    const channel = channelId ? await getChannelInfo(channelId, token) : await getMyChannel(token)
    return NextResponse.json<ApiResponse>({
      success: true,
      data: channel,
      message: channel
        ? 'Connected YouTube channel loaded'
        : 'This Google account has no YouTube channel. Sign in with the account (or Brand Account) that owns your channel.',
    })
  } catch (err) {
    return serverError('GET /api/channel', err)
  }
}

/** Look up a channel by ID (used by the manual "connect by channel ID" form). */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user && !isDemoMode()) return fail('Unauthorized', 401)

    const channelId = str((await readJson(request))?.channelId, 100)
    if (!channelId) return fail('channelId is required', 400)

    const { token } = youtubeAccess(session)
    const channel = await getChannelInfo(channelId, token ?? undefined)
    return NextResponse.json<ApiResponse>({ success: true, data: channel, message: `Connected channel ${channel.channelTitle}` })
  } catch (err) {
    return serverError('POST /api/channel', err)
  }
}
