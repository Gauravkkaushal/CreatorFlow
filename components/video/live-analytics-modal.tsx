'use client'

import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, Loader2, PenLine, X } from 'lucide-react'
import { apiCall } from '@/lib/use-insights'
import { formatDate, formatNumber } from '@/lib/utils'
import { VideoThumb } from '@/components/ui/video-thumb'
import type { VideoAnalytics } from '@/services/youtube'
import type { YouTubeVideo } from '@/types'

const duration = (seconds: number) => {
  const s = Math.round(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function DailyViews({ daily }: { daily: VideoAnalytics['daily'] }) {
  if (daily.length < 2) {
    return <p className="mt-3 text-sm text-fg-3">Not enough daily data yet. YouTube usually needs 1 to 2 days after publishing.</p>
  }
  const max = Math.max(...daily.map((d) => d.views), 1)
  const path = daily
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${4 + (i / (daily.length - 1)) * 92} ${91 - (d.views / max) * 76}`)
    .join(' ')
  return (
    <div className="mt-3 h-32 w-full rounded-lg border border-line bg-canvas p-2">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible" role="img" aria-label={`Daily views, peak ${formatNumber(max)}`}>
        {[20, 45, 70, 95].map((y) => <line key={y} x1="4" x2="96" y1={y} y2={y} stroke="currentColor" className="text-line" strokeWidth="0.5" />)}
        <path d={`${path} L 96 96 L 4 96 Z`} className="fill-accent" opacity="0.12" />
        <path d={path} fill="none" className="stroke-accent" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="meta mt-1 flex justify-between"><span>{formatDate(daily[0].date)}</span><span>{formatDate(daily[daily.length - 1].date)}</span></div>
    </div>
  )
}

/** Real YouTube Analytics for one of the creator's own videos. */
export function LiveAnalyticsModal({ video, onClose, onOptimize }: { video: YouTubeVideo; onClose: () => void; onOptimize: () => void }) {
  const query = useQuery({
    queryKey: ['video-analytics', video.id],
    queryFn: () => apiCall<VideoAnalytics>(`/api/videos/${video.id}/analytics?publishedAt=${encodeURIComponent(video.publishedAt)}`),
    staleTime: 10 * 60_000,
    retry: false,
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const t = query.data?.totals
  const metrics = t
    ? [
        { label: 'Views', value: formatNumber(t.views) },
        { label: 'Watch time', value: `${formatNumber(Math.round(t.estimatedMinutesWatched / 60))} hours` },
        { label: 'Average view duration', value: duration(t.averageViewDuration) },
        { label: 'Average percentage viewed', value: `${t.averageViewPercentage.toFixed(1)}%` },
        { label: 'Subscribers', value: `${t.subscribersGained - t.subscribersLost >= 0 ? '+' : ''}${formatNumber(t.subscribersGained - t.subscribersLost)}` },
        { label: 'Shares', value: formatNumber(t.shares) },
      ]
    : []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`Analytics for ${video.title}`} className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-line bg-card">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5 sm:px-6">
          <div className="flex min-w-0 gap-3">
            <div className="h-11 w-20 shrink-0 overflow-hidden rounded-md"><VideoThumb src={video.thumbnailUrl} title={video.title} className="p-1.5 [&>span:last-child]:text-[9px]" /></div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-accent-ink">Video analytics · since {formatDate(video.publishedAt)}</p>
              <h2 className="mt-0.5 truncate text-base font-medium text-fg sm:text-lg">{video.title}</h2>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-fg-3 hover:bg-raised hover:text-fg" aria-label="Close analytics"><X className="h-5 w-5" /></button>
        </div>

        <div className="p-4 sm:p-5">
          {query.isLoading && (
            <div role="status" className="flex items-center justify-center gap-3 py-16 text-sm text-fg-2"><Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />Loading from YouTube Analytics</div>
          )}
          {query.error && (
            <div role="alert" className="rounded-xl border border-negative/30 bg-negative-soft px-4 py-3 text-sm text-fg">
              {query.error.message}{' '}
              {/sign (out|in)/i.test(query.error.message) && <a href="/auth/signin" className="font-medium text-accent-ink underline underline-offset-2">Sign in again</a>}
            </div>
          )}
          {t && (
            <>
              <dl className="grid grid-cols-2 divide-line overflow-hidden rounded-xl border border-line bg-canvas sm:grid-cols-3">
                {metrics.map((m) => (
                  <div key={m.label} className="flex flex-col-reverse gap-1 border-b border-line p-3 [&:nth-last-child(-n+2)]:border-b-0 sm:[&:nth-last-child(-n+3)]:border-b-0">
                    <dt className="text-xs text-fg-3">{m.label}</dt>
                    <dd className="text-lg font-medium text-fg tabular-nums">{m.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4 rounded-xl border border-line bg-canvas p-4">
                <h3 className="text-sm font-medium text-fg">Daily views</h3>
                <p className="mt-0.5 text-xs text-fg-3">Last 28 days, from YouTube Analytics. The newest day or two can still be filling in.</p>
                <DailyViews daily={query.data!.daily} />
              </div>
              <p className="mt-4 text-xs text-fg-3">
                {formatNumber(t.likes)} likes and {formatNumber(t.comments)} comments in this period. Impressions and click-through rate are not in the YouTube API, so check them in Studio.
              </p>
            </>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={onOptimize} className="btn btn-secondary btn-sm"><PenLine className="h-3.5 w-3.5" strokeWidth={1.5} />Improve title and tags</button>
            <a href={`https://studio.youtube.com/video/${video.id}/analytics/tab-reach_viewers/period-default`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
              Open in YouTube Studio <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
