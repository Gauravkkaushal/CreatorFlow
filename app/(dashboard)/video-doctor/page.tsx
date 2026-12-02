'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Loader2, MessageSquare, PenLine, Scissors, Stethoscope } from 'lucide-react'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/dashboard/empty-state'
import { VideoThumb } from '@/components/ui/video-thumb'
import { useChannelVideos, useNow } from '@/lib/use-creator'
import { diagnoseChannel, VERDICT_LABEL, type Finding, type Verdict } from '@/lib/video-doctor'
import { cn, formatDate, formatDuration, formatNumber } from '@/lib/utils'

const VERDICT_CLASS: Record<Verdict, string> = {
  outlier: 'border-positive/30 bg-positive-soft text-positive',
  above: 'border-positive/20 text-positive',
  normal: '',
  below: 'border-negative/30 bg-negative-soft text-negative',
  new: '',
}
const FINDING_DOT: Record<Finding['tone'], string> = { positive: 'bg-positive', negative: 'bg-negative', neutral: 'bg-fg-3' }

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="surface p-4">
      <p className="text-[13px] text-fg-3">{label}</p>
      <p className="mt-2 text-2xl font-medium text-fg tabular-nums">{value}</p>
      {note && <p className="meta mt-1">{note}</p>}
    </div>
  )
}

export default function VideoDoctorPage() {
  const { videos, isLoading, error } = useChannelVideos()
  const now = useNow()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.search).get('video')
    if (fromLink) setSelectedId(fromLink)
  }, [])
  const report = useMemo(() => (now ? diagnoseChannel(videos, now) : null), [videos, now])
  const selected = report?.items.find((item) => item.video.id === selectedId) ?? report?.items[0]
  const maxOutlier = Math.max(...(report?.items.map((i) => i.outlier) ?? [1]), 1)

  return (
    <div className="space-y-6">
      <PageHeader title="Video doctor" description="Which videos beat your usual, which fell short, and the numbers behind each answer." />

      {error ? (
        <EmptyState icon={Stethoscope} title="Could not load your videos" description={error.message} />
      ) : isLoading || !report ? (
        <div className="surface flex items-center gap-3 p-6 text-sm text-fg-2"><Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />Reading your channel</div>
      ) : report.items.length < 3 ? (
        <EmptyState icon={Stethoscope} title="Not enough videos yet" description="The doctor compares each video with your others, so it needs at least 3 public uploads." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Typical views" value={formatNumber(Math.round(report.medianViews))} note={`median of ${report.items.length} videos`} />
            <Stat label="Typical engagement" value={`${(report.medianEngagement * 100).toFixed(1)}%`} note="likes + comments per view" />
            <Stat label="Outliers" value={String(report.items.filter((i) => i.verdict === 'outlier').length)} note="2x or more your typical views" />
            <Stat label="Best upload day" value={report.bestWeekday?.day ?? 'Not yet'} note={report.bestWeekday ? `${report.bestWeekday.outlier}x avg over ${report.bestWeekday.videos} videos` : 'post on 2+ different days to compare'} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <section className="surface overflow-hidden">
              <div className="border-b border-line px-4 py-3"><SectionHeader title="All videos" caption="Ranked by views against your typical video" /></div>
              <ul className="divide-y divide-line">
                {report.items.map((item) => (
                  <li key={item.video.id}>
                    <button onClick={() => setSelectedId(item.video.id)} className={cn('flex w-full items-center gap-3 px-4 py-3 text-left transition-colors', selected?.video.id === item.video.id ? 'bg-raised' : 'hover:bg-raised/50')}>
                      <span className="h-10 w-[72px] shrink-0 overflow-hidden rounded-md"><VideoThumb src={item.video.thumbnailUrl} title={item.video.title} className="p-1.5 [&>span:last-child]:text-[8px]" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 text-sm text-fg">{item.video.title}</span>
                        <span className="mt-1.5 flex items-center gap-2">
                          <span className="h-1 flex-1 overflow-hidden rounded-full bg-raised"><span className={cn('block h-full rounded-full', item.outlier >= 1 ? 'bg-fg-2' : 'bg-fg-3/60')} style={{ width: `${Math.max((item.outlier / maxOutlier) * 100, 3)}%` }} /></span>
                        </span>
                      </span>
                      <span className="w-12 shrink-0 text-right font-mono text-sm text-fg tabular-nums">{item.verdict === 'new' ? '–' : `${item.outlier}x`}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {selected && (
              <section className="surface h-fit p-5">
                <div className="flex items-start gap-4">
                  <span className="hidden h-16 w-28 shrink-0 overflow-hidden rounded-lg sm:block"><VideoThumb src={selected.video.thumbnailUrl} title={selected.video.title} className="p-2 [&>span:last-child]:text-[10px]" /></span>
                  <div className="min-w-0">
                    <span className={cn('tag', VERDICT_CLASS[selected.verdict])}>{VERDICT_LABEL[selected.verdict]}</span>
                    <h2 className="mt-2 text-lg font-medium leading-snug text-fg">{selected.video.title}</h2>
                    <p className="meta mt-1">{formatDate(selected.video.publishedAt)}{selected.video.duration ? ` · ${formatDuration(selected.video.duration)}` : ''}</p>
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-3 gap-3">
                  {[
                    ['Views', formatNumber(selected.views)],
                    ['Per day', formatNumber(selected.viewsPerDay)],
                    ['Engagement', `${(selected.engagementRate * 100).toFixed(1)}%`],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg border border-line bg-canvas p-3">
                      <dt className="text-[12px] text-fg-3">{label}</dt>
                      <dd className="mt-1 text-lg font-medium text-fg tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>

                <h3 className="mt-6 text-sm font-medium text-fg">What the numbers say</h3>
                <ul className="mt-3 space-y-3">
                  {selected.findings.map((finding) => (
                    <li key={finding.title} className="flex gap-3">
                      <span className={cn('mt-2 h-1.5 w-1.5 shrink-0 rounded-full', FINDING_DOT[finding.tone])} />
                      <div>
                        <p className="text-sm text-fg">{finding.title}</p>
                        <p className="mt-0.5 text-[13px] leading-5 text-fg-2">{finding.evidence}</p>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
                  <Link href={`/title-lab?topic=${encodeURIComponent(selected.video.title)}`} className="btn btn-secondary btn-sm"><PenLine className="h-3.5 w-3.5" strokeWidth={1.5} />Rework the title</Link>
                  <Link href={`/repurpose?video=${encodeURIComponent(selected.video.id)}`} className="btn btn-ghost btn-sm"><Scissors className="h-3.5 w-3.5" strokeWidth={1.5} />Turn into Shorts</Link>
                  <Link href="/comments" className="btn btn-ghost btn-sm"><MessageSquare className="h-3.5 w-3.5" strokeWidth={1.5} />Read comments</Link>
                </div>
                <p className="mt-4 text-[12px] leading-5 text-fg-3">Based on public counts: views, likes, comments, length, title and upload day. Click-through rate and retention live in YouTube Studio.</p>
              </section>
            )}
          </div>
        </>
      )}
    </div>
  )
}
