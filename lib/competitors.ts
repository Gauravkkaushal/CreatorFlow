import { median, outlierScore } from '@/lib/video-doctor'
import type { YouTubeVideo } from '@/types'

export type ChannelRef = { kind: 'handle'; value: string } | { kind: 'id'; value: string }

/**
 * Accepts what creators paste: "@handle", "handle", a channel ID, or a
 * youtube.com/@handle or /channel/UC... URL. Returns null when it cannot tell.
 */
export function parseChannelInput(input: string): ChannelRef | null {
  const raw = input.trim()
  if (!raw) return null
  const fromUrl = raw.match(/youtube\.com\/(?:(@[\w.-]+)|channel\/(UC[\w-]{20,}))/i)
  if (fromUrl) return fromUrl[1] ? { kind: 'handle', value: fromUrl[1] } : { kind: 'id', value: fromUrl[2] }
  if (/^UC[\w-]{20,}$/.test(raw)) return { kind: 'id', value: raw }
  const handle = raw.startsWith('@') ? raw : `@${raw}`
  return /^@[\w.-]{3,30}$/.test(handle) ? { kind: 'handle', value: handle } : null
}

export interface RankedVideo {
  video: YouTubeVideo
  outlier: number
}

/** A channel's videos scored against that channel's own median views, best first. */
export function rankByOutlier(videos: YouTubeVideo[]): { median: number; ranked: RankedVideo[] } {
  const base = median(videos.map((video) => video.viewCount ?? 0))
  return {
    median: base,
    ranked: videos
      .map((video) => ({ video, outlier: outlierScore(video.viewCount ?? 0, base) }))
      .sort((a, b) => b.outlier - a.outlier),
  }
}
