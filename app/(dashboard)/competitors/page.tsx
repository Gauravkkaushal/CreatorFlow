'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { ExternalLink, Loader2, PenLine, Plus, Telescope, X } from 'lucide-react'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/dashboard/empty-state'
import { VideoThumb } from '@/components/ui/video-thumb'
import { apiCall } from '@/lib/use-insights'
import { isClientDemoMode } from '@/lib/demo-mode'
import { DEMO_COMPETITORS, type CompetitorChannel } from '@/lib/demo-creator'
import { useStoredState } from '@/lib/use-creator'
import { parseChannelInput, rankByOutlier } from '@/lib/competitors'
import { cn, formatDate, formatNumber, getInitials } from '@/lib/utils'

const isDemo = isClientDemoMode()
const MAX_CHANNELS = 8
const OUTLIER_MIN = 1.5

export default function CompetitorsPage() {
  const [tracked, setTracked] = useStoredState<string[]>('cf-competitors', isDemo ? DEMO_COMPETITORS.map((c) => c.handle) : [])
  const [input, setInput] = useState('')
  const [inputError, setInputError] = useState<string | null>(null)

  const queries = useQueries({
    queries: tracked.map((handle) => ({
      queryKey: ['competitor', handle.toLowerCase()],
      queryFn: async (): Promise<CompetitorChannel> => {
        if (isDemo) {
          const match = DEMO_COMPETITORS.find((c) => c.handle.toLowerCase() === handle.toLowerCase())
          if (!match) throw new Error('Demo mode only has the sample channels.')
          return match
        }
        return apiCall<CompetitorChannel>(`/api/competitors?channel=${encodeURIComponent(handle)}`)
      },
      staleTime: 30 * 60_000,
      retry: 1,
    })),
  })

  const channels = queries.flatMap((q) => (q.data ? [q.data] : []))
  const outliers = channels
    .flatMap((channel) => rankByOutlier(channel.videos).ranked.map((r) => ({ ...r, channel })))
    .filter((r) => r.outlier >= OUTLIER_MIN)
    .sort((a, b) => b.outlier - a.outlier)

  const add = () => {
    const ref = parseChannelInput(input)
    if (!ref) return setInputError('Paste a channel link, @handle or channel ID.')
    const key = ref.value
    if (tracked.some((t) => t.toLowerCase() === key.toLowerCase())) return setInputError('Already tracking this channel.')
    if (tracked.length >= MAX_CHANNELS) return setInputError(`You can track up to ${MAX_CHANNELS} channels.`)
    if (isDemo && !DEMO_COMPETITORS.some((c) => c.handle.toLowerCase() === key.toLowerCase())) {
      return setInputError(`Demo mode has sample channels only (${DEMO_COMPETITORS.map((c) => c.handle).join(', ')}). Connect YouTube to track any channel.`)
    }
    setTracked((prev) => [...prev, key])
    setInput('')
    setInputError(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Competitors" description="Videos from channels in your niche that did far better than their usual. Proven ideas to make in your own style." />

      <div className="surface p-4">
        <form onSubmit={(e) => { e.preventDefault(); add() }} className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="channel-input" className="sr-only">Channel to track</label>
          <input id="channel-input" value={input} onChange={(e) => { setInput(e.target.value); setInputError(null) }} placeholder="Paste a channel link or @handle" className="field" />
          <button type="submit" disabled={!input.trim()} className="btn btn-primary shrink-0"><Plus className="h-4 w-4" strokeWidth={1.5} />Track channel</button>
        </form>
        {inputError && <p className="mt-2 text-[13px] text-negative">{inputError}</p>}
        {tracked.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2">
            {tracked.map((handle, index) => {
              const q = queries[index]
              return (
                <li key={handle} className={cn('flex h-8 items-center gap-2 rounded-lg border pl-2 pr-1 text-[13px]', q?.error ? 'border-negative/40 text-negative' : 'border-line text-fg-2')}>
                  {q?.isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} /> : <span className="flex h-5 w-5 items-center justify-center rounded bg-raised text-[10px] text-fg">{getInitials(q?.data?.channelTitle ?? handle.replace('@', ''))}</span>}
                  <span title={q?.error?.message}>{q?.data?.channelTitle ?? handle}</span>
                  {q?.data && <span className="meta">{formatNumber(q.data.subscriberCount)}</span>}
                  <button onClick={() => setTracked((prev) => prev.filter((t) => t !== handle))} className="rounded p-1 text-fg-3 hover:bg-raised hover:text-fg" aria-label={`Stop tracking ${handle}`}><X className="h-3 w-3" strokeWidth={1.5} /></button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {tracked.length === 0 ? (
        <EmptyState icon={Telescope} title="Track 3 to 5 channels in your niche" description="Pick channels your viewers also watch. Their outlier videos show topics with proven demand." />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <section className="surface overflow-hidden">
            <div className="border-b border-line px-4 py-3"><SectionHeader title="Outlier videos" caption={`${OUTLIER_MIN}x or more their channel's typical views`} /></div>
            {outliers.length === 0 ? (
              <p className="p-6 text-sm text-fg-3">{queries.some((q) => q.isLoading) ? 'Loading channels…' : 'No outliers in their latest uploads right now.'}</p>
            ) : (
              <ul className="divide-y divide-line">
                {outliers.map(({ video, outlier, channel }) => (
                  <li key={video.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                    <span className="aspect-video w-full shrink-0 overflow-hidden rounded-lg sm:h-[68px] sm:w-[120px]"><VideoThumb src={video.thumbnailUrl} title={video.title} className="p-2 [&>span:last-child]:text-[10px]" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm text-fg">{video.title}</p>
                      <p className="meta mt-1">{channel.channelTitle} · {formatNumber(video.viewCount ?? 0)} views · {formatDate(video.publishedAt)}</p>
                    </div>
                    <div className="flex items-center gap-2 sm:flex-col sm:items-end">
                      <span className="font-mono text-base text-positive tabular-nums">{outlier}x</span>
                      <div className="flex gap-1">
                        <Link href={`/title-lab?topic=${encodeURIComponent(video.title)}`} className="btn btn-secondary btn-sm"><PenLine className="h-3.5 w-3.5" strokeWidth={1.5} />My version</Link>
                        {!isDemo && <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm" aria-label={`Watch ${video.title}`}><ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} /></a>}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="space-y-3">
            {channels.map((channel) => {
              const { median, ranked } = rankByOutlier(channel.videos)
              return (
                <div key={channel.channelId} className="surface p-4">
                  <p className="text-sm font-medium text-fg">{channel.channelTitle}</p>
                  <p className="meta mt-0.5">{channel.handle}</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
                    <div><dt className="text-fg-3">Subs</dt><dd className="mt-0.5 text-sm text-fg tabular-nums">{formatNumber(channel.subscriberCount)}</dd></div>
                    <div><dt className="text-fg-3">Typical</dt><dd className="mt-0.5 text-sm text-fg tabular-nums">{formatNumber(Math.round(median))}</dd></div>
                    <div><dt className="text-fg-3">Outliers</dt><dd className="mt-0.5 text-sm text-fg tabular-nums">{ranked.filter((r) => r.outlier >= OUTLIER_MIN).length}/{ranked.length}</dd></div>
                  </dl>
                </div>
              )
            })}
            <p className="px-1 text-[12px] leading-5 text-fg-3">Compares each channel&apos;s latest uploads with its own median, so small and big channels are judged fairly.</p>
          </aside>
        </div>
      )}
    </div>
  )
}
