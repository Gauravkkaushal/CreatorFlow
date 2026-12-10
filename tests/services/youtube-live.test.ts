/**
 * The real-channel path, run against mocked Google API responses:
 * YouTube Data API v3, YouTube Analytics API v2, error mapping, and the
 * routes that feed the dashboard and the Grow tools.
 */
jest.mock('@/lib/auth', () => ({ auth: jest.fn() }))

import { NextRequest } from 'next/server'
import {
  getMyChannel,
  getMyVideos,
  getMyVideoComments,
  getVideoAnalytics,
  getChannelInfo,
  toYouTubeError,
  YouTubeApiError,
} from '@/services/youtube'
import { missingYouTubeScopes, youtubeAccess, YT_ANALYTICS_SCOPE, YT_READ_SCOPE, YT_WRITE_SCOPE } from '@/lib/youtube-access'

const { auth } = require('@/lib/auth') as { auth: jest.Mock }

type Handler = (url: URL, init?: RequestInit) => { status?: number; body: unknown }
const calls: { url: URL; init?: RequestInit }[] = []

function mockGoogle(handler: Handler) {
  calls.length = 0
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    calls.push({ url, init })
    const { status = 200, body } = handler(url, init)
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch
}

const googleError = (code: number, reason: string, message = reason) => ({
  status: code,
  body: { error: { code, message, errors: [{ reason, message }] } },
})

// A small real-looking channel: 3 uploads, one private with no statistics, one with hidden likes
function channelApi(url: URL) {
  const path = url.pathname.replace('/youtube/v3', '')
  if (path === '/channels' && url.searchParams.get('part') === 'contentDetails') {
    return { body: { items: [{ contentDetails: { relatedPlaylists: { uploads: 'UUreal' } } }] } }
  }
  if (path === '/channels') {
    return {
      body: {
        items: [{
          id: 'UCreal123',
          snippet: { title: 'Gaurav Builds', description: 'Real channel', thumbnails: { default: { url: 'd.jpg' }, high: { url: 'h.jpg' } } },
          statistics: { subscriberCount: '1520', videoCount: '3' },
        }],
      },
    }
  }
  if (path === '/playlistItems') {
    return { body: { items: ['vidA', 'vidB', 'vidC'].map((videoId) => ({ contentDetails: { videoId } })) } }
  }
  if (path === '/videos') {
    return {
      body: {
        items: [
          { id: 'vidA', snippet: { title: 'A', description: '', publishedAt: '2026-11-01T00:00:00Z', thumbnails: { medium: { url: 'a.jpg' } } }, statistics: { viewCount: '1200', likeCount: '80', commentCount: '9' }, contentDetails: { duration: 'PT8M' }, status: { privacyStatus: 'public' } },
          { id: 'vidB', snippet: { title: 'B', description: '', publishedAt: '2026-11-10T00:00:00Z', thumbnails: { default: { url: 'b.jpg' } } }, statistics: { viewCount: '300', commentCount: '2' }, contentDetails: { duration: 'PT45S' }, status: { privacyStatus: 'unlisted' } },
          { id: 'vidC', snippet: { title: 'C', description: '', publishedAt: '2026-12-01T00:00:00Z', thumbnails: {} }, status: { privacyStatus: 'private' } },
        ],
      },
    }
  }
  return { status: 404, body: {} }
}

const env = process.env
beforeEach(() => {
  process.env = { ...env, DEMO_MODE: 'false', YOUTUBE_API_KEY: 'AIza-restricted-key' }
  auth.mockReset()
})
afterAll(() => {
  process.env = env
})

describe('YouTube Data API (live)', () => {
  it('reads the signed-in channel with the OAuth token and never sends the API key with it', async () => {
    mockGoogle(channelApi)
    const channel = await getMyChannel('ya29.token')
    expect(channel).toEqual({
      channelId: 'UCreal123',
      channelTitle: 'Gaurav Builds',
      channelDescription: 'Real channel',
      thumbnailUrl: 'h.jpg',
      subscriberCount: 1520,
      videoCount: 3,
    })
    expect(calls[0].url.searchParams.get('mine')).toBe('true')
    expect(calls[0].url.searchParams.has('key')).toBe(false)
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe('Bearer ya29.token')
  })

  it('returns null when the Google account has no channel', async () => {
    mockGoogle(() => ({ body: { kind: 'youtube#channelListResponse', pageInfo: { totalResults: 0 } } }))
    expect(await getMyChannel('tok')).toBeNull()
  })

  it('lists uploads (private and unlisted too) and tolerates missing statistics and hidden likes', async () => {
    mockGoogle(channelApi)
    const videos = await getMyVideos('tok', 500)
    expect(videos.map((v) => [v.id, v.privacyStatus, v.viewCount, v.likeCount])).toEqual([
      ['vidA', 'public', 1200, 80],
      ['vidB', 'unlisted', 300, 0],
      ['vidC', 'private', 0, 0],
    ])
    expect(videos[1].thumbnailUrl).toBe('b.jpg')
    expect(videos[2].thumbnailUrl).toBe('')
    // playlistItems rejects maxResults above 50
    expect(calls.find((c) => c.url.pathname.endsWith('/playlistItems'))?.url.searchParams.get('maxResults')).toBe('50')
    // 3 calls, about 3 quota units; never /search (100 units)
    expect(calls).toHaveLength(3)
  })

  it('returns no comments, instead of failing, when a video has comments turned off', async () => {
    mockGoogle(() => googleError(403, 'commentsDisabled', 'The video identified by the videoId parameter has disabled comments.'))
    expect(await getMyVideoComments('tok', 'vidA')).toEqual([])
  })

  it('uses the token for channel lookups by ID, and the key only when there is no token', async () => {
    mockGoogle(channelApi)
    await getChannelInfo('UCreal123', 'tok')
    expect(calls[0].url.searchParams.has('key')).toBe(false)
    await getChannelInfo('UCreal123')
    expect(calls[1].url.searchParams.get('key')).toBe('AIza-restricted-key')
  })

  it('fails a channel lookup with no token and no key, rather than answering with the sample channel', async () => {
    delete process.env.YOUTUBE_API_KEY
    mockGoogle(channelApi)
    await expect(getChannelInfo('UCreal123')).rejects.toMatchObject({ status: 401 })
  })

  it('lists no videos, instead of failing, for a channel that has never uploaded', async () => {
    mockGoogle((url) => (url.pathname.endsWith('/playlistItems') ? googleError(404, 'playlistNotFound') : channelApi(url)))
    expect(await getMyVideos('tok')).toEqual([])
  })

  it('can fetch the newest comments first', async () => {
    mockGoogle(() => ({ body: { items: [] } }))
    await getMyVideoComments('tok', 'vidA', 50, 'time')
    await getMyVideoComments('tok', 'vidA')
    expect(calls.map((c) => c.url.searchParams.get('order'))).toEqual(['time', 'relevance'])
  })
})

describe('Google error mapping', () => {
  it.each([
    [403, 'quotaExceeded', 429, /quota/i],
    [403, 'accessNotConfigured', 503, /not enabled/i],
    [403, 'insufficientPermissions', 403, /tick every YouTube box/i],
    [401, 'authError', 401, /sign in again/i],
    [400, 'keyInvalid', 500, /YOUTUBE_API_KEY/],
  ])('%i %s becomes %i with an actionable message', (code, reason, status, message) => {
    const err = toYouTubeError(code, googleError(code, reason).body)
    expect(err).toBeInstanceOf(YouTubeApiError)
    expect(err.status).toBe(status)
    expect(err.message).toMatch(message)
  })

  it('recognises a disabled Analytics API from the Google message alone', () => {
    const err = toYouTubeError(403, { error: { code: 403, message: 'YouTube Analytics API has not been used in project 123 before or it is disabled.', status: 'PERMISSION_DENIED' } }, 'YouTube Analytics API')
    expect(err.status).toBe(503)
    expect(err.message).toMatch(/YouTube Analytics API is not enabled/)
  })
})

describe('YouTube Analytics API (live)', () => {
  const analyticsApi: Handler = (url) => {
    if (url.searchParams.get('dimensions') === 'day') {
      return {
        body: {
          columnHeaders: [{ name: 'day' }, { name: 'views' }, { name: 'estimatedMinutesWatched' }],
          rows: [['2026-11-30', 40, 120], ['2026-12-01', 55, 170]],
        },
      }
    }
    return {
      body: {
        columnHeaders: ['views', 'estimatedMinutesWatched', 'averageViewDuration', 'averageViewPercentage', 'subscribersGained', 'subscribersLost', 'likes', 'comments', 'shares'].map((name) => ({ name })),
        rows: [[1200, 5400, 270, 46.3, 14, 2, 80, 9, 6]],
      },
    }
  }

  it('reads lifetime totals and a 28-day daily series for one video', async () => {
    mockGoogle(analyticsApi)
    const data = await getVideoAnalytics('tok', 'vidA', '2026-11-01T00:00:00Z', new Date('2026-12-03T06:00:00Z'))
    expect(data.totals).toEqual({ views: 1200, estimatedMinutesWatched: 5400, averageViewDuration: 270, averageViewPercentage: 46.3, subscribersGained: 14, subscribersLost: 2, likes: 80, comments: 9, shares: 6 })
    expect(data.daily).toEqual([
      { date: '2026-11-30', views: 40, estimatedMinutesWatched: 120 },
      { date: '2026-12-01', views: 55, estimatedMinutesWatched: 170 },
    ])
    const [totals, daily] = calls.map((c) => c.url)
    expect(totals.origin + totals.pathname).toBe('https://youtubeanalytics.googleapis.com/v2/reports')
    expect(totals.searchParams.get('ids')).toBe('channel==MINE')
    expect(totals.searchParams.get('filters')).toBe('video==vidA')
    expect(totals.searchParams.get('startDate')).toBe('2026-11-01')
    expect(totals.searchParams.get('endDate')).toBe('2026-12-03')
    expect(daily.searchParams.get('startDate')).toBe('2026-11-06')
  })

  it('returns zeros, not an error, for a brand-new video with no rows yet', async () => {
    mockGoogle(() => ({ body: { columnHeaders: [], rows: [] } }))
    const data = await getVideoAnalytics('tok', 'vidC', '2026-12-03T05:00:00Z', new Date('2026-12-03T06:00:00Z'))
    expect(data.totals.views).toBe(0)
    expect(data.daily).toEqual([])
  })

  it('never asks for dates before YouTube Analytics history begins', async () => {
    mockGoogle(analyticsApi)
    await getVideoAnalytics('tok', 'old', '2010-01-01T00:00:00Z', new Date('2026-12-03T00:00:00Z'))
    expect(calls[0].url.searchParams.get('startDate')).toBe('2015-07-01')
  })
})

describe('sign-in permissions', () => {
  it('flags scopes the creator unticked on the Google consent screen', () => {
    expect(missingYouTubeScopes(`openid email ${YT_READ_SCOPE} ${YT_WRITE_SCOPE} ${YT_ANALYTICS_SCOPE}`)).toEqual([])
    expect(missingYouTubeScopes('openid email profile')).toEqual([YT_READ_SCOPE, YT_WRITE_SCOPE, YT_ANALYTICS_SCOPE])
    expect(missingYouTubeScopes(`openid ${YT_WRITE_SCOPE}`)).toEqual([YT_ANALYTICS_SCOPE])
  })

  it('explains an expired or incomplete sign-in', () => {
    expect(youtubeAccess({ user: { id: 'u' }, accessToken: 'tok', expires: '' })).toEqual({ token: 'tok', problem: null })
    expect(youtubeAccess({ user: { id: 'u' }, accessToken: 'tok', error: 'RefreshAccessTokenError', expires: '' }).problem?.status).toBe(401)
    expect(youtubeAccess({ user: { id: 'u' }, accessToken: 'tok', error: 'MissingYouTubeScope', expires: '' }).problem?.message).toMatch(/tick every YouTube box/)
    expect(youtubeAccess(null).problem?.status).toBe(401)
  })
})

describe('routes on a real channel', () => {
  it('GET /api/videos returns the real uploads', async () => {
    mockGoogle(channelApi)
    auth.mockResolvedValue({ user: { id: 'u' }, accessToken: 'tok' })
    const { GET } = await import('@/app/api/videos/route')
    const json = await (await GET(new NextRequest('http://localhost/api/videos?maxResults=50'))).json()
    expect(json.success).toBe(true)
    expect(json.data.map((v: { id: string }) => v.id)).toEqual(['vidA', 'vidB', 'vidC'])
  })

  it('GET /api/videos answers 429 with a readable message when the daily quota is gone', async () => {
    mockGoogle(() => googleError(403, 'quotaExceeded', 'The request cannot be completed because you have exceeded your quota.'))
    auth.mockResolvedValue({ user: { id: 'u' }, accessToken: 'tok' })
    const { GET } = await import('@/app/api/videos/route')
    const res = await GET(new NextRequest('http://localhost/api/videos'))
    expect(res.status).toBe(429)
    expect((await res.json()).error).toMatch(/resets at midnight Pacific/)
  })

  it('GET /api/channel returns null data (not an error) for a Google account without a channel', async () => {
    mockGoogle(() => ({ body: { items: [] } }))
    auth.mockResolvedValue({ user: { id: 'u' }, accessToken: 'tok' })
    const { GET } = await import('@/app/api/channel/route')
    const json = await (await GET(new NextRequest('http://localhost/api/channel'))).json()
    expect(json).toMatchObject({ success: true, data: null })
    expect(json.message).toMatch(/Brand Account/)
  })

  it('GET /api/channel asks to sign in again when the token could not be refreshed', async () => {
    auth.mockResolvedValue({ user: { id: 'u' }, accessToken: 'old', error: 'RefreshAccessTokenError' })
    const { GET } = await import('@/app/api/channel/route')
    const res = await GET(new NextRequest('http://localhost/api/channel'))
    expect(res.status).toBe(401)
    expect((await res.json()).error).toMatch(/sign in again/i)
  })

  it('GET /api/videos/[id]/analytics serves real analytics, and explains a missing Analytics permission', async () => {
    const { GET } = await import('@/app/api/videos/[id]/analytics/route')
    const params = { params: Promise.resolve({ id: 'dQw4w9WgXcQ' }) }
    auth.mockResolvedValue({ user: { id: 'u' }, accessToken: 'tok' })

    mockGoogle(() => ({ body: { columnHeaders: [{ name: 'views' }], rows: [[42]] } }))
    const json = await (await GET(new NextRequest('http://localhost/api/videos/dQw4w9WgXcQ/analytics?publishedAt=2026-11-01T00:00:00Z'), params)).json()
    expect(json.success).toBe(true)
    expect(json.data.totals.views).toBe(42)

    // Signed in before yt-analytics.readonly was requested
    mockGoogle(() => ({ status: 403, body: { error: { code: 403, message: 'Request had insufficient authentication scopes.', status: 'PERMISSION_DENIED', details: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }] } } }))
    const res = await GET(new NextRequest('http://localhost/api/videos/vidA/analytics'), params)
    expect(res.status).toBe(403)
    expect((await res.json()).error).toMatch(/Sign out, sign in again/)
  })

  it('GET /api/videos/[id]/analytics rejects malformed ids before calling Google', async () => {
    mockGoogle(channelApi)
    auth.mockResolvedValue({ user: { id: 'u' }, accessToken: 'tok' })
    const { GET } = await import('@/app/api/videos/[id]/analytics/route')
    const res = await GET(new NextRequest('http://localhost/x'), { params: Promise.resolve({ id: '../../etc' }) })
    expect(res.status).toBe(400)
    expect(calls).toHaveLength(0)
  })
})
