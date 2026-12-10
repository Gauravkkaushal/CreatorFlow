/**
 * Request schemas for every API route.
 *
 * Each route validates its body or query with one of these before doing any work, so
 * untrusted input never reaches the AI prompt, the YouTube API or the database unchecked.
 * Strings are trimmed and length-capped; unknown keys are dropped.
 */
import { z } from 'zod'

const text = (max: number) => z.string().trim().max(max)
const required = (max: number) => text(max).min(1, 'is required')
const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), text(max).optional())
/** A list of short strings. Non-strings are dropped, long items are cut, extra items ignored: lenient, never unbounded. */
const shortList = (items: number, max: number) =>
  z
    .array(z.unknown())
    .max(500)
    .default([])
    .transform((list) =>
      list
        .filter((v): v is string => typeof v === 'string')
        .map((v) => v.trim().slice(0, max))
        .filter(Boolean)
        .slice(0, items)
    )

/** An integer query param clamped into [min, max]; anything unparseable becomes the fallback. */
const clampedInt = (min: number, max: number, fallback: number) =>
  z.preprocess((v) => {
    const n = Math.trunc(Number(v))
    return Number.isFinite(n) && v !== undefined && v !== '' ? Math.min(Math.max(n, min), max) : fallback
  }, z.number().int())

export const LanguageSchema = z.enum(['english', 'hinglish']).default('english')

/** YouTube ids: channel UC…, video 11 chars, comment ids are longer and may contain dots. */
const YouTubeId = z.string().trim().regex(/^[\w.-]{1,200}$/, 'is not a valid YouTube id')
export const VideoIdSchema = z.string().regex(/^[\w-]{6,20}$/, 'Invalid video id')

// ─── AI ──────────────────────────────────────────────────────────────────────

export const GenerateIdeasBody = z.object({
  topic: required(200),
  tone: optionalText(60),
  targetAudience: optionalText(200),
  format: optionalText(60),
  channelContext: optionalText(500),
})

export const GenerateScriptBody = z.object({
  title: required(200),
  topic: optionalText(300),
  keywords: shortList(10, 60),
  language: LanguageSchema,
})

export const TitleIdeasBody = z.object({
  topic: required(200),
  keyword: optionalText(80),
  language: LanguageSchema,
})

export const RepurposeBody = z.object({
  title: required(200),
  description: optionalText(3000),
  questions: shortList(5, 300),
  keywords: shortList(10, 100),
})

export const OptimizeVideoBody = z
  .object({
    videoId: VideoIdSchema.optional(),
    title: optionalText(200),
    currentDescription: optionalText(5000),
    currentTags: shortList(100, 100),
  })
  .refine((b) => b.title || b.videoId, { message: 'title or videoId is required' })

// ─── Settings ────────────────────────────────────────────────────────────────

export const PersonaBody = z.object({ niche: text(100), tone: text(100), targetAudience: text(200) })

// ─── Comments ────────────────────────────────────────────────────────────────

export const ReplyDraftsBody = z.object({
  comment: required(2000),
  videoTitle: optionalText(200),
  authorName: optionalText(80),
})

export const PostReplyBody = z.object({
  parentId: YouTubeId,
  // YouTube's own limit for a comment is 10,000 characters
  text: required(10_000),
})

export const CommentsQuery = z.object({
  videos: clampedInt(1, 10, 5),
})

// ─── Channel & videos ────────────────────────────────────────────────────────

export const ChannelLookupBody = z.object({ channelId: YouTubeId })
export const ChannelQuery = z.object({ channelId: YouTubeId.optional() })

export const VideosQuery = z.object({
  maxResults: clampedInt(1, 50, 25),
})

export const AnalyticsQuery = z.object({
  publishedAt: z.iso.datetime({ offset: true }).optional().catch(undefined),
})

export const CompetitorQuery = z.object({
  channel: required(300),
})

export const InsightsQuery = z.object({
  videoId: VideoIdSchema.optional().catch(undefined),
})
