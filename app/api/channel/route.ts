import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isDemoMode, DEMO_CHANNEL } from '@/lib/demo-mode'
import { getMyChannel, getChannelInfo } from '@/services/youtube'
import { youtubeAccess } from '@/lib/youtube-access'
import { fail, ok, parseBody, parseQuery, rateLimit, serverError } from '@/lib/api-helpers'
import { ChannelLookupBody, ChannelQuery } from '@/schemas/api'

/** The signed-in user's own channel. data: null means this Google account has no channel. */
export async function GET(request: NextRequest) {
  // Read the request before the try so Next 16 knows this route is dynamic
  const query = parseQuery(request, ChannelQuery)
  try {
    if (isDemoMode()) return ok(DEMO_CHANNEL, { message: 'Demo channel active' })
    if (query.error) return query.error

    const session = await auth()
    if (!session?.user) return fail('Unauthorized', 401)
    const limited = rateLimit(request, 'read', session.user.id)
    if (limited) return limited
    const access = youtubeAccess(session)
    if (access.problem) return fail(access.problem.message, access.problem.status)

    const { channelId } = query.data
    const channel = channelId ? await getChannelInfo(channelId, access.token) : await getMyChannel(access.token)
    return ok(channel, {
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
    const limited = rateLimit(request, 'read', session?.user?.id)
    if (limited) return limited

    const { data, error } = await parseBody(request, ChannelLookupBody)
    if (error) return error

    const { token } = youtubeAccess(session)
    const channel = await getChannelInfo(data.channelId, token ?? undefined)
    return ok(channel, { message: `Connected channel ${channel.channelTitle}` })
  } catch (err) {
    return serverError('POST /api/channel', err)
  }
}
