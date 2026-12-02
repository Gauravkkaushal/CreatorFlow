/**
 * Video doctor: compares each video with the rest of the channel and explains
 * the difference with numbers the creator can check, not a black-box verdict.
 */
import type { YouTubeVideo } from '@/types'
import { scoreTitle } from '@/lib/title-score'

export type Verdict = 'outlier' | 'above' | 'normal' | 'below' | 'new'

export interface Finding {
  tone: 'positive' | 'negative' | 'neutral'
  title: string
  evidence: string
}

export interface Diagnosis {
  video: YouTubeVideo
  views: number
  ageDays: number
  viewsPerDay: number
  /** Views divided by the channel median. 1 means a typical video. */
  outlier: number
  engagementRate: number
  titleScore: number
  verdict: Verdict
  findings: Finding[]
}

export interface ChannelDiagnosis {
  medianViews: number
  medianEngagement: number
  medianMinutes: number
  bestWeekday: { day: string; outlier: number; videos: number } | null
  items: Diagnosis[]
}

const DAY_MS = 86_400_000
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
/** Videos younger than this are still collecting their first views. */
export const NEW_VIDEO_DAYS = 3

export function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Views relative to a baseline, rounded to one decimal. 0 when there is no baseline. */
export function outlierScore(views: number, baseline: number): number {
  if (baseline <= 0) return 0
  return Math.round((views / baseline) * 10) / 10
}

/** ISO 8601 duration (PT1H2M3S) to minutes. */
export function durationMinutes(iso?: string): number {
  const match = iso?.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!match) return 0
  return Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0) + Number(match[3] ?? 0) / 60
}

export function verdictFor(outlier: number, ageDays: number): Verdict {
  if (ageDays < NEW_VIDEO_DAYS) return 'new'
  if (outlier >= 2) return 'outlier'
  if (outlier >= 1.25) return 'above'
  if (outlier >= 0.75) return 'normal'
  return 'below'
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  outlier: 'Outlier',
  above: 'Above usual',
  normal: 'Typical',
  below: 'Below usual',
  new: 'Too new to judge',
}

const pct = (n: number) => `${(n * 100).toFixed(1)}%`

export function diagnoseChannel(videos: YouTubeVideo[], now: number): ChannelDiagnosis {
  const publicVideos = videos.filter((v) => v.privacyStatus !== 'private')
  const engagement = (v: YouTubeVideo) => {
    const views = v.viewCount ?? 0
    return views > 0 ? ((v.likeCount ?? 0) + (v.commentCount ?? 0)) / views : 0
  }
  const medianViews = median(publicVideos.map((v) => v.viewCount ?? 0))
  const medianEngagement = median(publicVideos.map(engagement))
  const medianMinutes = median(publicVideos.map((v) => durationMinutes(v.duration)).filter((m) => m > 0))
  const medianCommentsPer1k = median(publicVideos.map((v) => ((v.commentCount ?? 0) / Math.max(v.viewCount ?? 0, 1)) * 1000))

  const items: Diagnosis[] = publicVideos.map((video) => {
    const views = video.viewCount ?? 0
    const ageDays = Math.max((now - new Date(video.publishedAt).getTime()) / DAY_MS, 0)
    const outlier = outlierScore(views, medianViews)
    const rate = engagement(video)
    const titleResult = scoreTitle(video.title)
    const minutes = durationMinutes(video.duration)
    const verdict = verdictFor(outlier, ageDays)
    const findings: Finding[] = []

    if (verdict === 'new') {
      findings.push({ tone: 'neutral', title: 'Still collecting its first views', evidence: `Published ${ageDays < 1 ? 'today' : `${Math.floor(ageDays)} day${Math.floor(ageDays) === 1 ? '' : 's'} ago`}. Check again after day ${NEW_VIDEO_DAYS}.` })
    } else if (outlier >= 1.25) {
      findings.push({ tone: 'positive', title: `${outlier}x your typical views`, evidence: `${views.toLocaleString('en-US')} views against a channel median of ${Math.round(medianViews).toLocaleString('en-US')}.` })
    } else if (outlier < 0.75) {
      findings.push({ tone: 'negative', title: `${Math.round((1 - outlier) * 100)}% below your typical views`, evidence: `${views.toLocaleString('en-US')} views against a channel median of ${Math.round(medianViews).toLocaleString('en-US')}.` })
    } else {
      findings.push({ tone: 'neutral', title: 'Views in your normal range', evidence: `${views.toLocaleString('en-US')} views, median is ${Math.round(medianViews).toLocaleString('en-US')}.` })
    }

    if (medianEngagement > 0 && views > 0) {
      const ratio = rate / medianEngagement
      if (ratio >= 1.2) findings.push({ tone: 'positive', title: 'Viewers reacted more than usual', evidence: `Likes and comments are ${pct(rate)} of views, your median is ${pct(medianEngagement)}.` })
      else if (ratio <= 0.8) findings.push({ tone: 'negative', title: 'Fewer likes and comments than usual', evidence: `${pct(rate)} of views against your median of ${pct(medianEngagement)}. Ask a question on screen to invite comments.` })
    }

    const commentsPer1k = ((video.commentCount ?? 0) / Math.max(views, 1)) * 1000
    if (medianCommentsPer1k > 0 && commentsPer1k >= medianCommentsPer1k * 1.4) {
      findings.push({ tone: 'positive', title: 'Started a conversation', evidence: `${commentsPer1k.toFixed(1)} comments per 1,000 views, your median is ${medianCommentsPer1k.toFixed(1)}. Read them in the comment inbox for follow-up ideas.` })
    }

    if (titleResult.score < 60) {
      const weakest = titleResult.checks.find((c) => c.status === 'bad') ?? titleResult.checks.find((c) => c.status === 'warn')
      findings.push({ tone: 'negative', title: `Title scores ${titleResult.score}/100`, evidence: weakest ? weakest.detail : 'Try a clearer payoff in the title.' })
    } else if (titleResult.score >= 80 && outlier >= 1) {
      findings.push({ tone: 'positive', title: `Strong title (${titleResult.score}/100)`, evidence: 'Clear length, a reason to click and clean formatting.' })
    }

    if (medianMinutes > 0 && minutes > 0) {
      if (minutes >= medianMinutes * 1.35 && outlier < 1) {
        findings.push({ tone: 'negative', title: 'Longer than your usual videos', evidence: `${Math.round(minutes)} min against your median of ${Math.round(medianMinutes)} min. Long videos need a stronger reason to start.` })
      } else if (minutes <= medianMinutes * 0.7 && outlier >= 1.25) {
        findings.push({ tone: 'positive', title: 'Shorter and it worked', evidence: `${Math.round(minutes)} min against your median of ${Math.round(medianMinutes)} min.` })
      }
    }

    return { video, views, ageDays, viewsPerDay: ageDays > 0 ? Math.round(views / ageDays) : views, outlier, engagementRate: rate, titleScore: titleResult.score, verdict, findings }
  })

  // Best publishing weekday: needs at least two judged videos on that day
  const byDay = new Map<number, number[]>()
  for (const item of items) {
    if (item.verdict === 'new') continue
    const day = new Date(item.video.publishedAt).getUTCDay()
    byDay.set(day, [...(byDay.get(day) ?? []), item.outlier])
  }
  let bestWeekday: ChannelDiagnosis['bestWeekday'] = null
  // With one upload day there is nothing to compare
  for (const [day, scores] of byDay.size > 1 ? byDay : []) {
    if (scores.length < 2) continue
    const avg = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
    if (!bestWeekday || avg > bestWeekday.outlier) bestWeekday = { day: WEEKDAYS[day], outlier: avg, videos: scores.length }
  }

  items.sort((a, b) => b.outlier - a.outlier)
  return { medianViews, medianEngagement, medianMinutes, bestWeekday, items }
}
