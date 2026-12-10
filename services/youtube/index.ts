/**
 * YouTube Service Layer
 *
 * Wraps YouTube Data API v3. Falls back to demo mode when
 * YOUTUBE_API_KEY / OAuth token is not available.
 */

import {
  DEMO_CHANNEL,
  DEMO_VIDEOS,
  DEMO_COMMENTS,
  isDemoMode,
} from '@/lib/demo-mode'
import type { YouTubeVideo, YouTubeComment, ConnectedChannel } from '@/types'
import { TTLCache, cachingEnabled, hashKey } from '@/lib/cache'

/**
 * Per-user reads are cached briefly so moving between dashboard pages does not spend
 * YouTube quota again for the same data. Keys are hashed because they include the token.
 */
const USER_READ_TTL_MS = 60_000
const ANALYTICS_TTL_MS = 5 * 60_000
const userReads = new TTLCache<unknown>(1000)

function cachedRead<T>(token: string, url: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  if (!cachingEnabled()) return load()
  return userReads.wrap(hashKey(token, url), ttlMs, load) as Promise<T>
}

/** For tests and after writes that should be visible at once. */
export function __clearYouTubeCache() {
  userReads.clear()
}

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

export interface ChannelInfo {
  channelId: string
  channelTitle: string
  channelDescription: string
  thumbnailUrl: string
  subscriberCount: number
  videoCount: number
}

export interface FetchVideosOptions {
  maxResults?: number
  pageToken?: string
}

export interface FetchCommentsOptions {
  maxResults?: number
  pageToken?: string
  order?: 'time' | 'relevance'
}

// ─────────────────────────────────────────────
// Errors
// ─────────────────────────────────────────────

/** A YouTube / Google API failure, with a message a creator can act on and the HTTP status to answer with. */
export class YouTubeApiError extends Error {
  constructor(message: string, public status: number, public reason: string, public detail?: string) {
    super(message)
    this.name = 'YouTubeApiError'
  }
}

interface GoogleErrorBody {
  error?: {
    code?: number
    message?: string
    status?: string
    errors?: Array<{ reason?: string; message?: string }>
    details?: Array<{ reason?: string; metadata?: Record<string, string> }>
  }
}

/** Turns a failed Google API response into a YouTubeApiError with a readable message. */
export function toYouTubeError(httpStatus: number, body: GoogleErrorBody, api = 'YouTube Data API v3'): YouTubeApiError {
  const e = body.error ?? {}
  const reason = e.errors?.[0]?.reason || e.details?.find((d) => d.reason)?.reason || e.status || 'unknown'
  const detail = e.message
  const has = (...names: string[]) => names.some((n) => reason === n || detail?.includes(n))

  if (has('quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded', 'RATE_LIMIT_EXCEEDED')) {
    return new YouTubeApiError('YouTube API quota for today is used up. It resets at midnight Pacific time (about 1 PM IST). Try again after that.', 429, reason, detail)
  }
  if (has('accessNotConfigured', 'SERVICE_DISABLED') || detail?.includes('has not been used in project')) {
    return new YouTubeApiError(`${api} is not enabled in your Google Cloud project. Enable it in Google Cloud Console > APIs & Services > Library, wait a minute, then try again.`, 503, reason, detail)
  }
  if (has('insufficientPermissions', 'ACCESS_TOKEN_SCOPE_INSUFFICIENT') || (httpStatus === 403 && detail?.toLowerCase().includes('scope'))) {
    return new YouTubeApiError('CreatorFlow is missing a YouTube permission. Sign out, sign in again and tick every YouTube box on the Google consent screen.', 403, reason, detail)
  }
  if (httpStatus === 401 || has('authError', 'UNAUTHENTICATED')) {
    return new YouTubeApiError('Your YouTube access has expired. Please sign in again.', 401, reason, detail)
  }
  if (has('keyInvalid', 'API_KEY_INVALID')) {
    return new YouTubeApiError('YOUTUBE_API_KEY in .env.local is not valid. Fix it or leave it empty (sign-in works without it).', 500, reason, detail)
  }
  if (has('commentsDisabled')) {
    return new YouTubeApiError('Comments are turned off for this video.', 403, reason, detail)
  }
  if (has('forbidden') && api.includes('Analytics')) {
    return new YouTubeApiError('YouTube Analytics is only available for videos on your own channel.', 403, reason, detail)
  }
  if (httpStatus === 404 || has('notFound', 'channelNotFound', 'videoNotFound')) {
    return new YouTubeApiError('YouTube could not find that channel or video.', 404, reason, detail)
  }
  return new YouTubeApiError(`YouTube API error ${httpStatus}${detail ? `: ${detail}` : ''}`, httpStatus >= 500 ? 502 : httpStatus, reason, detail)
}

async function readGoogleError(res: Response, api?: string): Promise<YouTubeApiError> {
  const body = (await res.json().catch(() => ({}))) as GoogleErrorBody
  return toYouTubeError(res.status, body, api)
}

// ─────────────────────────────────────────────
// Demo Adapter
// ─────────────────────────────────────────────

class YouTubeDemoAdapter {
  async getChannelInfo(_channelId: string): Promise<ChannelInfo> {
    await new Promise((r) => setTimeout(r, 200))
    return {
      channelId: DEMO_CHANNEL.channelId,
      channelTitle: DEMO_CHANNEL.channelTitle,
      channelDescription: DEMO_CHANNEL.channelDescription,
      thumbnailUrl: DEMO_CHANNEL.thumbnailUrl,
      subscriberCount: DEMO_CHANNEL.subscriberCount,
      videoCount: DEMO_CHANNEL.videoCount,
    }
  }

  async getRecentVideos(
    _channelId: string,
    options: FetchVideosOptions = {}
  ): Promise<{ videos: YouTubeVideo[]; nextPageToken?: string }> {
    await new Promise((r) => setTimeout(r, 300))
    const { maxResults = 10 } = options
    return {
      videos: DEMO_VIDEOS.slice(0, maxResults) as YouTubeVideo[],
    }
  }

  async getVideoComments(
    _videoId: string,
    options: FetchCommentsOptions = {}
  ): Promise<{ comments: YouTubeComment[]; nextPageToken?: string }> {
    await new Promise((r) => setTimeout(r, 300))
    const { maxResults = 50 } = options
    const filtered = DEMO_COMMENTS.filter((c) => c.videoId === _videoId)
    const all = filtered.length > 0 ? filtered : DEMO_COMMENTS
    return {
      comments: all.slice(0, maxResults) as YouTubeComment[],
    }
  }

  async getAllCommentsForVideo(videoId: string): Promise<YouTubeComment[]> {
    const { comments } = await this.getVideoComments(videoId, { maxResults: 300 })
    return comments
  }

  async getMyChannel(_accessToken?: string): Promise<ChannelInfo | null> {
    await new Promise((r) => setTimeout(r, 200))
    return {
      channelId: DEMO_CHANNEL.channelId,
      channelTitle: DEMO_CHANNEL.channelTitle,
      channelDescription: DEMO_CHANNEL.channelDescription,
      thumbnailUrl: DEMO_CHANNEL.thumbnailUrl,
      subscriberCount: DEMO_CHANNEL.subscriberCount,
      videoCount: DEMO_CHANNEL.videoCount,
    }
  }

  async getMyVideos(maxResults = 25): Promise<YouTubeVideo[]> {
    const { videos } = await this.getRecentVideos('', { maxResults })
    return videos
  }
}

function pickThumb(t: { default?: { url: string }; medium?: { url: string }; high?: { url: string } } = {}): string {
  return t.high?.url || t.medium?.url || t.default?.url || ''
}

// ─────────────────────────────────────────────
// Live Adapter (YouTube Data API v3)
// ─────────────────────────────────────────────

class YouTubeLiveAdapter {
  private apiKey?: string
  private BASE = 'https://www.googleapis.com/youtube/v3'

  constructor(apiKey?: string) {
    this.apiKey = apiKey
  }

  private async get<T>(path: string, params: Record<string, string | number>, token?: string): Promise<T> {
    const url = new URL(this.BASE + path)
    // An OAuth token is enough on its own. Sending the key too breaks every call when the key
    // is restricted (HTTP referrer / IP) or belongs to another Cloud project.
    if (this.apiKey && !token) {
      url.searchParams.set('key', this.apiKey)
    }
    if (!token && !this.apiKey) {
      throw new YouTubeApiError('Sign in with Google (or set YOUTUBE_API_KEY) to load YouTube data.', 401, 'noCredentials')
    }
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, String(v))
    }
    const headers: Record<string, string> = {}
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
    const load = async () => {
      // Per-user (token) responses must never land in the shared fetch cache
      const res = await fetch(url.toString(), token ? { headers, cache: 'no-store' } : { next: { revalidate: 300 } })
      if (!res.ok) throw await readGoogleError(res)
      return res.json() as T
    }
    return token ? cachedRead(token, url.toString(), USER_READ_TTL_MS, load) : load()
  }

  async getMyChannel(accessToken: string): Promise<ChannelInfo | null> {
    const data = await this.get<{
      items?: Array<{
        id: string
        snippet: {
          title: string
          description: string
          thumbnails: { default?: { url: string }; medium?: { url: string }; high?: { url: string } }
        }
        statistics?: { subscriberCount?: string; videoCount?: string }
      }>
    }>('/channels', {
      part: 'snippet,statistics',
      mine: 'true',
    }, accessToken)

    const item = data.items?.[0]
    if (!item) return null

    return {
      channelId: item.id,
      channelTitle: item.snippet.title,
      channelDescription: item.snippet.description || '',
      thumbnailUrl: pickThumb(item.snippet.thumbnails),
      subscriberCount: parseInt(item.statistics?.subscriberCount || '0', 10),
      videoCount: parseInt(item.statistics?.videoCount || '0', 10),
    }
  }

  async getChannelInfo(channelId: string, token?: string): Promise<ChannelInfo> {
    const data = await this.get<{
      items?: Array<{
        id: string
        snippet: { title: string; description: string; thumbnails: { default?: { url: string }; medium?: { url: string }; high?: { url: string } } }
        statistics?: { subscriberCount?: string; videoCount?: string }
      }>
    }>('/channels', {
      part: 'snippet,statistics',
      id: channelId,
    }, token)

    const item = data.items?.[0]
    if (!item) throw new YouTubeApiError(`No YouTube channel found for ${channelId}`, 404, 'channelNotFound')

    return {
      channelId: item.id,
      channelTitle: item.snippet.title,
      channelDescription: item.snippet.description || '',
      thumbnailUrl: pickThumb(item.snippet.thumbnails),
      subscriberCount: parseInt(item.statistics?.subscriberCount || '0', 10),
      videoCount: parseInt(item.statistics?.videoCount || '0', 10),
    }
  }

  async getRecentVideos(
    channelId: string,
    options: FetchVideosOptions = {}
  ): Promise<{ videos: YouTubeVideo[]; nextPageToken?: string }> {
    const { maxResults = 10, pageToken } = options

    // Step 1 — search for video IDs
    const searchParams: Record<string, string | number> = {
      part: 'snippet',
      channelId,
      type: 'video',
      order: 'date',
      maxResults,
    }
    if (pageToken) searchParams.pageToken = pageToken

    const searchData = await this.get<{
      items?: Array<{ id: { videoId: string } }>
      nextPageToken?: string
    }>('/search', searchParams)

    const videos = await this.getVideoDetails((searchData.items ?? []).map((i) => i.id.videoId))
    return { videos, nextPageToken: searchData.nextPageToken }
  }

  /** Videos of the signed-in user's own channel, newest first, including private and unlisted ones. */
  async getMyVideos(accessToken: string, maxResults = 25): Promise<YouTubeVideo[]> {
    // Uploads playlist costs 2 quota units vs 100 for /search
    const channels = await this.get<{
      items?: Array<{ contentDetails: { relatedPlaylists: { uploads: string } } }>
    }>('/channels', { part: 'contentDetails', mine: 'true' }, accessToken)

    const uploads = channels.items?.[0]?.contentDetails.relatedPlaylists.uploads
    if (!uploads) return []

    return this.getVideoDetails(await this.getUploadIds(uploads, Math.min(Math.max(maxResults, 1), 50), accessToken), accessToken)
  }

  /** Video ids in an uploads playlist. YouTube answers 404 for a channel that has never uploaded: that is an empty list, not an error. */
  private async getUploadIds(playlistId: string, maxResults: number, token?: string): Promise<string[]> {
    try {
      const playlist = await this.get<{ items?: Array<{ contentDetails: { videoId: string } }> }>(
        '/playlistItems',
        { part: 'contentDetails', playlistId, maxResults },
        token
      )
      return playlist.items?.map((i) => i.contentDetails.videoId) ?? []
    } catch (err) {
      if (err instanceof YouTubeApiError && err.reason === 'playlistNotFound') return []
      throw err
    }
  }

  /** Any public channel by @handle or channel ID, with its latest uploads. About 4 quota units. */
  async getPublicChannelWithVideos(ref: { kind: 'handle' | 'id'; value: string }, token?: string, maxResults = 20): Promise<{ channel: ChannelInfo; handle?: string; videos: YouTubeVideo[] } | null> {
    const data = await this.get<{
      items?: Array<{
        id: string
        snippet: { title: string; description: string; customUrl?: string; thumbnails: { default?: { url: string }; medium?: { url: string }; high?: { url: string } } }
        statistics: { subscriberCount?: string; videoCount?: string }
        contentDetails: { relatedPlaylists: { uploads: string } }
      }>
    }>('/channels', {
      part: 'snippet,statistics,contentDetails',
      ...(ref.kind === 'handle' ? { forHandle: ref.value } : { id: ref.value }),
    }, token)
    const item = data.items?.[0]
    if (!item) return null
    const videos = await this.getVideoDetails(await this.getUploadIds(item.contentDetails.relatedPlaylists.uploads, maxResults, token), token)
    return {
      channel: {
        channelId: item.id,
        channelTitle: item.snippet.title,
        channelDescription: item.snippet.description || '',
        thumbnailUrl: pickThumb(item.snippet.thumbnails),
        subscriberCount: parseInt(item.statistics.subscriberCount || '0', 10),
        videoCount: parseInt(item.statistics.videoCount || '0', 10),
      },
      handle: item.snippet.customUrl,
      videos,
    }
  }

  /** Reply to a top-level comment as the signed-in channel. Needs the youtube.force-ssl scope. */
  async replyToComment(accessToken: string, parentId: string, text: string): Promise<{ id: string }> {
    const url = new URL(this.BASE + '/comments')
    url.searchParams.set('part', 'snippet')
    const res = await fetch(url.toString(), {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ snippet: { parentId, textOriginal: text } }),
      cache: 'no-store',
    })
    if (!res.ok) throw await readGoogleError(res)
    const json = (await res.json()) as { id: string }
    return { id: json.id }
  }

  private async getVideoDetails(ids: string[], token?: string): Promise<YouTubeVideo[]> {
    if (!ids.length) return []
    // /videos takes at most 50 ids per call
    if (ids.length > 50) {
      const chunks: string[][] = []
      for (let i = 0; i < ids.length; i += 50) chunks.push(ids.slice(i, i + 50))
      return (await Promise.all(chunks.map((c) => this.getVideoDetails(c, token)))).flat()
    }

    const videoData = await this.get<{
      items?: Array<{
        id: string
        snippet: {
          title: string
          description: string
          publishedAt: string
          thumbnails: { default?: { url: string }; medium?: { url: string }; high?: { url: string } }
          tags?: string[]
          categoryId?: string
        }
        // statistics is missing for some private/processing videos; likeCount is missing when likes are hidden
        statistics?: { viewCount?: string; likeCount?: string; commentCount?: string }
        contentDetails?: { duration?: string }
        status?: { privacyStatus?: string }
      }>
    }>('/videos', {
      part: 'snippet,statistics,contentDetails,status',
      id: ids.join(','),
    }, token)

    return (videoData.items ?? []).map((v) => ({
      id: v.id,
      title: v.snippet.title,
      description: v.snippet.description,
      thumbnailUrl: v.snippet.thumbnails.medium?.url || pickThumb(v.snippet.thumbnails),
      publishedAt: v.snippet.publishedAt,
      privacyStatus: (v.status?.privacyStatus ?? 'public') as YouTubeVideo['privacyStatus'],
      viewCount: parseInt(v.statistics?.viewCount ?? '0', 10),
      likeCount: parseInt(v.statistics?.likeCount ?? '0', 10),
      commentCount: parseInt(v.statistics?.commentCount ?? '0', 10),
      tags: v.snippet.tags,
      categoryId: v.snippet.categoryId,
      duration: v.contentDetails?.duration,
    }))
  }

  async getVideoComments(
    videoId: string,
    options: FetchCommentsOptions = {},
    token?: string
  ): Promise<{ comments: YouTubeComment[]; nextPageToken?: string }> {
    const { maxResults = 100, pageToken, order = 'relevance' } = options
    const params: Record<string, string | number> = {
      part: 'snippet',
      videoId,
      maxResults,
      order,
      textFormat: 'plainText',
    }
    if (pageToken) params.pageToken = pageToken

    const data = await this.get<{
      items?: Array<{
        id: string
        snippet: {
          topLevelComment: {
            id: string
            snippet: {
              videoId: string
              textDisplay: string
              authorDisplayName: string
              authorChannelId?: { value: string }
              likeCount: number
              publishedAt: string
              updatedAt: string
            }
          }
        }
      }>
      nextPageToken?: string
    }>('/commentThreads', params, token)

    const comments: YouTubeComment[] = (data.items ?? []).map((item) => {
      const s = item.snippet.topLevelComment.snippet
      return {
        id: item.snippet.topLevelComment.id,
        videoId: s.videoId,
        text: s.textDisplay,
        authorName: s.authorDisplayName,
        authorChannelId: s.authorChannelId?.value,
        likeCount: s.likeCount,
        publishedAt: s.publishedAt,
        updatedAt: s.updatedAt,
      }
    })

    return { comments, nextPageToken: data.nextPageToken }
  }

  async getAllCommentsForVideo(videoId: string, limit = 300): Promise<YouTubeComment[]> {
    const all: YouTubeComment[] = []
    let pageToken: string | undefined

    while (all.length < limit) {
      const remaining = limit - all.length
      const { comments, nextPageToken } = await this.getVideoComments(videoId, {
        maxResults: Math.min(remaining, 100),
        pageToken,
      })
      all.push(...comments)
      if (!nextPageToken) break
      pageToken = nextPageToken
    }

    return all
  }
}

// ─────────────────────────────────────────────
// Factory
// ─────────────────────────────────────────────

let _youtubeAdapter: YouTubeLiveAdapter | YouTubeDemoAdapter | null = null

export function getYouTubeService(): YouTubeLiveAdapter | YouTubeDemoAdapter {
  if (_youtubeAdapter) return _youtubeAdapter

  const apiKey = process.env.YOUTUBE_API_KEY
  if (isDemoMode() || !apiKey) {
    _youtubeAdapter = new YouTubeDemoAdapter()
  } else {
    _youtubeAdapter = new YouTubeLiveAdapter(apiKey)
  }
  return _youtubeAdapter
}

/**
 * Reset the cached YouTube adapter singleton.
 * Use this in tests to prevent adapter state from leaking between test cases:
 *
 *   import { __resetYouTubeServiceForTests } from '@/services/youtube'
 *   beforeEach(() => { __resetYouTubeServiceForTests() })
 */
export function __resetYouTubeServiceForTests(): void {
  _youtubeAdapter = null
}

export const getMyChannel = async (accessToken?: string): Promise<ChannelInfo | null> => {
  if (isDemoMode()) {
    return new YouTubeDemoAdapter().getMyChannel()
  }
  if (!accessToken) return null
  const adapter = new YouTubeLiveAdapter(process.env.YOUTUBE_API_KEY)
  return adapter.getMyChannel(accessToken)
}

/** Comments on one of the signed-in user's videos (top ones unless order is 'time'); [] when the video has comments turned off. */
export const getMyVideoComments = async (accessToken: string, videoId: string, maxResults = 50, order?: FetchCommentsOptions['order']): Promise<YouTubeComment[]> => {
  if (isDemoMode()) {
    return (await new YouTubeDemoAdapter().getVideoComments(videoId, { maxResults })).comments
  }
  try {
    const { comments } = await new YouTubeLiveAdapter(process.env.YOUTUBE_API_KEY).getVideoComments(videoId, { maxResults, order }, accessToken)
    return comments
  } catch (err) {
    if (err instanceof YouTubeApiError && err.reason === 'commentsDisabled') return []
    throw err
  }
}

export const getMyVideos = async (accessToken?: string, maxResults?: number): Promise<YouTubeVideo[]> => {
  if (isDemoMode()) {
    return new YouTubeDemoAdapter().getMyVideos(maxResults)
  }
  if (!accessToken) return []
  return new YouTubeLiveAdapter(process.env.YOUTUBE_API_KEY).getMyVideos(accessToken, maxResults)
}

export const getPublicChannelWithVideos = (ref: { kind: 'handle' | 'id'; value: string }, accessToken?: string, maxResults?: number) =>
  new YouTubeLiveAdapter(process.env.YOUTUBE_API_KEY).getPublicChannelWithVideos(ref, accessToken, maxResults)

export const replyToComment = (accessToken: string, parentId: string, text: string) =>
  new YouTubeLiveAdapter(process.env.YOUTUBE_API_KEY).replyToComment(accessToken, parentId, text)

// ─────────────────────────────────────────────
// YouTube Analytics API v2 (own channel only)
// ─────────────────────────────────────────────

export interface VideoAnalytics {
  videoId: string
  startDate: string
  endDate: string
  totals: {
    views: number
    estimatedMinutesWatched: number
    averageViewDuration: number
    averageViewPercentage: number
    subscribersGained: number
    subscribersLost: number
    likes: number
    comments: number
    shares: number
  }
  /** Views per day, oldest first, for the last 28 days (or since publish if newer). */
  daily: { date: string; views: number; estimatedMinutesWatched: number }[]
  isDemo: boolean
}

const ANALYTICS_BASE = 'https://youtubeanalytics.googleapis.com/v2/reports'
const TOTAL_METRICS = ['views', 'estimatedMinutesWatched', 'averageViewDuration', 'averageViewPercentage', 'subscribersGained', 'subscribersLost', 'likes', 'comments', 'shares'] as const

const isoDay = (d: Date) => d.toISOString().slice(0, 10)

async function analyticsReport(accessToken: string, params: Record<string, string>) {
  const url = new URL(ANALYTICS_BASE)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  return cachedRead(accessToken, url.toString(), ANALYTICS_TTL_MS, async () => {
    const res = await fetch(url.toString(), { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' })
    if (!res.ok) throw await readGoogleError(res, 'YouTube Analytics API')
    return (await res.json()) as { columnHeaders?: { name: string }[]; rows?: (string | number)[][] }
  })
}

/** Lifetime totals and a 28-day daily views series for one of the signed-in user's own videos. */
export async function getVideoAnalytics(accessToken: string, videoId: string, publishedAt?: string, now = new Date()): Promise<VideoAnalytics> {
  // Analytics history starts 2015-07-01, and the newest 1-2 days are usually still empty
  const parsed = publishedAt ? Date.parse(publishedAt) : NaN
  const published = Math.max(Number.isNaN(parsed) ? 0 : parsed, Date.UTC(2015, 6, 1))
  const startDate = isoDay(new Date(Math.min(published, now.getTime())))
  const endDate = isoDay(now)
  const dailyStart = isoDay(new Date(Math.min(Math.max(published, now.getTime() - 27 * 86_400_000), now.getTime())))
  const common = { ids: 'channel==MINE', filters: `video==${videoId}`, endDate }

  const [totalsRes, dailyRes] = await Promise.all([
    analyticsReport(accessToken, { ...common, startDate, metrics: TOTAL_METRICS.join(',') }),
    analyticsReport(accessToken, { ...common, startDate: dailyStart, metrics: 'views,estimatedMinutesWatched', dimensions: 'day', sort: 'day' }),
  ])

  const headers = totalsRes.columnHeaders?.map((h) => h.name) ?? [...TOTAL_METRICS]
  const row = totalsRes.rows?.[0] ?? []
  const totals = Object.fromEntries(
    TOTAL_METRICS.map((m) => [m, Number(row[headers.indexOf(m)] ?? 0) || 0])
  ) as VideoAnalytics['totals']

  const dh = dailyRes.columnHeaders?.map((h) => h.name) ?? ['day', 'views', 'estimatedMinutesWatched']
  const daily = (dailyRes.rows ?? []).map((r) => ({
    date: String(r[dh.indexOf('day')]),
    views: Number(r[dh.indexOf('views')]) || 0,
    estimatedMinutesWatched: Number(r[dh.indexOf('estimatedMinutesWatched')]) || 0,
  }))

  return { videoId, startDate, endDate, totals, daily, isDemo: false }
}

// Named exports
/** Any channel by ID. Live mode uses the signed-in user's token when given, else YOUTUBE_API_KEY, else fails: never sample data. */
export const getChannelInfo = (channelId: string, accessToken?: string) =>
  isDemoMode()
    ? getYouTubeService().getChannelInfo(channelId)
    : new YouTubeLiveAdapter(process.env.YOUTUBE_API_KEY).getChannelInfo(channelId, accessToken)

export const getRecentVideos = (channelId: string, options?: FetchVideosOptions) =>
  getYouTubeService().getRecentVideos(channelId, options)

export const getVideoComments = (videoId: string, options?: FetchCommentsOptions) =>
  getYouTubeService().getVideoComments(videoId, options)

export const getAllCommentsForVideo = (videoId: string, limit?: number) =>
  getYouTubeService().getAllCommentsForVideo(videoId, limit)

export const youtubeService = {
  getChannelInfo: (channelId: string) => getYouTubeService().getChannelInfo(channelId),
  getMyChannel: (accessToken?: string) => getMyChannel(accessToken),
  getRecentVideos: (channelId: string, options?: FetchVideosOptions) => getYouTubeService().getRecentVideos(channelId, options),
  getVideoComments: (videoId: string, options?: FetchCommentsOptions) => getYouTubeService().getVideoComments(videoId, options),
  getAllCommentsForVideo: (videoId: string, limit?: number) => getYouTubeService().getAllCommentsForVideo(videoId, limit),
  syncChannel: async (channelId: string) => {
    const service = getYouTubeService()
    const channelInfo = await service.getChannelInfo(channelId)
    const { videos } = await service.getRecentVideos(channelId, { maxResults: 10 })
    // Use the strongly-typed id field from YouTubeVideo
    const firstVideo = videos[0] as YouTubeVideo | undefined
    const firstVideoId = firstVideo?.id ?? 'demo-video-1'
    const { comments } = await service.getVideoComments(firstVideoId, { maxResults: 50 })
    return {
      channelInfo,
      videos,
      comments,
      syncedAt: new Date(),
    }
  },
}

// Helper to build a ConnectedChannel-like object from live info
export function channelInfoToConnected(
  info: ChannelInfo,
  userId: string
): Omit<ConnectedChannel, '_id' | 'connectedAt' | 'updatedAt'> {
  return {
    userId,
    channelId: info.channelId,
    channelTitle: info.channelTitle,
    channelDescription: info.channelDescription,
    thumbnailUrl: info.thumbnailUrl,
    subscriberCount: info.subscriberCount,
    videoCount: info.videoCount,
    scopes: ['https://www.googleapis.com/auth/youtube.readonly'],
    status: 'active',
  }
}
