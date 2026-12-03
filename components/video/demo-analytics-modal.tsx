'use client'

import { useState } from 'react'
import { Clock, ExternalLink, Eye, Gauge, MousePointerClick, PenLine, ThumbsUp, TrendingUp, Users, X } from 'lucide-react'
import { DEMO_VIDEOS } from '@/lib/demo-mode'
import { formatDate, formatNumber } from '@/lib/utils'
import { VideoThumb } from '@/components/ui/video-thumb'
import type { YouTubeVideo } from '@/types'

/*
 * YouTube Studio-style analytics for a demo video. The numbers are derived from the sample
 * video's views and labelled "Demo data"; live mode uses LiveAnalyticsModal instead.
 */

type VideoItem = YouTubeVideo

type AnalyticsTab = 'overview' | 'reach' | 'engagement' | 'audience'

const ANALYTICS_TABS: { key: AnalyticsTab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'reach', label: 'Reach' },
  { key: 'engagement', label: 'Engagement' },
  { key: 'audience', label: 'Audience' },
]

function getVideoAnalytics(video: VideoItem) {
  const views = video.viewCount ?? 0
  const likes = video.likeCount ?? 0
  const comments = video.commentCount ?? 0
  const videoIndex = DEMO_VIDEOS.findIndex((item) => item.id === video.id) + 1
  const averageViewDuration = 8 * 60 + videoIndex * 71
  const watchHours = Math.round((views * averageViewDuration) / 3600)
  const impressions = Math.round(views * (18.4 + videoIndex * 0.8))
  const ctr = 4.8 + videoIndex * 0.4
  const retention = 38 + videoIndex * 3
  const returning = Math.round(views * (0.31 + videoIndex * 0.02))
  const uniqueViewers = Math.round(views * 0.72)
  const subscribers = Math.round(views * (0.008 + videoIndex * 0.001))
  const points = [12, 25, 38, 48, 56, 62, 69, 75, 81, 86, 92, 97].map((base, index) =>
    Math.round((views / 100) * (base / 10) * (index === 0 ? 0.74 : 1))
  )

  return { views, likes, comments, averageViewDuration, watchHours, impressions, ctr, retention, returning, uniqueViewers, subscribers, points }
}

function formatWatchDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function AnalyticsChart({ points, color = '#e5002e' }: { points: number[]; color?: string }) {
  const max = Math.max(...points, 1)
  const path = points.map((point, index) => {
    const x = 4 + (index / (points.length - 1)) * 92
    const y = 91 - (point / max) * 76
    return `${index === 0 ? 'M' : 'L'} ${x} ${y}`
  }).join(' ')

  return (
    <div className="mt-3 h-28 w-full rounded-lg border border-line bg-canvas p-2">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible" aria-label="Video performance chart" role="img">
        {[20, 45, 70, 95].map((y) => <line key={y} x1="4" x2="96" y1={y} y2={y} stroke="rgba(237,237,237,0.08)" strokeWidth="0.5" />)}
        <path d={`${path} L 96 96 L 4 96 Z`} fill={color} opacity="0.12" />
        <path d={path} fill="none" stroke={color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="meta mt-1 flex justify-between"><span>Published</span><span>Last 7 days</span><span>Today</span></div>
    </div>
  )
}

interface Props {
  video: VideoItem
  onClose: () => void
  onOptimize: () => void
}

export function DemoAnalyticsModal({ video, onClose, onOptimize }: Props) {
  const [tab, setTab] = useState<AnalyticsTab>('overview')
  const data = getVideoAnalytics(video)
  const engagement = data.views ? ((data.likes + data.comments) / data.views * 100).toFixed(1) : '0.0'
  const tabContent: Record<AnalyticsTab, { eyebrow: string; heading: string; description: string; metrics: { label: string; value: string; change?: string; icon: typeof Eye }[]; chartLabel: string }> = {
    overview: {
      eyebrow: 'Since published', heading: `${formatNumber(data.views)} views`, description: 'Performance compared with your typical videos.', chartLabel: 'Views',
      metrics: [
        { label: 'Views', value: formatNumber(data.views), change: '+18% vs usual', icon: Eye },
        { label: 'Watch time', value: `${formatNumber(data.watchHours)} hours`, change: '+12% vs usual', icon: Clock },
        { label: 'Subscribers', value: `+${data.subscribers}`, change: '+4 vs usual', icon: Users },
      ],
    },
    reach: {
      eyebrow: 'How viewers find this video', heading: `${formatNumber(data.impressions)} impressions`, description: 'Thumbnail impressions and click-through performance.', chartLabel: 'Impressions',
      metrics: [
        { label: 'Impressions', value: formatNumber(data.impressions), change: '+21% vs usual', icon: Eye },
        { label: 'Impressions click-through rate', value: `${data.ctr.toFixed(1)}%`, change: '+0.6% vs usual', icon: MousePointerClick },
        { label: 'Views from impressions', value: formatNumber(Math.round(data.impressions * data.ctr / 100)), icon: TrendingUp },
      ],
    },
    engagement: {
      eyebrow: 'How viewers engage', heading: `${formatWatchDuration(data.averageViewDuration)} average view duration`, description: 'Watch time and audience retention for this video.', chartLabel: 'Audience retention',
      metrics: [
        { label: 'Watch time', value: `${formatNumber(data.watchHours)} hours`, change: '+12% vs usual', icon: Clock },
        { label: 'Average view duration', value: formatWatchDuration(data.averageViewDuration), change: '+0:42 vs usual', icon: Gauge },
        { label: 'Likes & comments', value: `${engagement}%`, change: 'Engagement rate', icon: ThumbsUp },
      ],
    },
    audience: {
      eyebrow: 'Who is watching', heading: `${formatNumber(data.uniqueViewers)} unique viewers`, description: 'Your audience activity for this individual video.', chartLabel: 'Unique viewers',
      metrics: [
        { label: 'Unique viewers', value: formatNumber(data.uniqueViewers), change: '+16% vs usual', icon: Users },
        { label: 'Returning viewers', value: formatNumber(data.returning), change: '+9% vs usual', icon: TrendingUp },
        { label: 'New subscribers', value: `+${data.subscribers}`, change: 'From this video', icon: Users },
      ],
    },
  }
  const activeAnalytics = tabContent[tab]
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={(event) => event.target === event.currentTarget && onClose()}>
        <div className="w-full max-w-5xl overflow-hidden rounded-xl border border-line bg-card">
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5 sm:px-6">
            <div className="flex min-w-0 gap-3">
              <div className="h-11 w-20 shrink-0 overflow-hidden rounded-md"><VideoThumb src={video.thumbnailUrl} title={video.title} className="p-1.5 [&>span:last-child]:text-[9px]" /></div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-accent-ink">Video analytics</p>
                <h2 className="mt-0.5 truncate text-base font-medium text-fg sm:text-lg">{video.title}</h2>
              </div>
            </div>
            <button onClick={() => onClose()} className="rounded-lg p-1 text-fg-3 hover:bg-raised hover:text-fg" aria-label="Close analytics"><X className="h-5 w-5" /></button>
          </div>

          <div className="flex gap-5 overflow-x-auto border-b border-line px-5 sm:px-6">
            {ANALYTICS_TABS.map((t) => <button key={t.key} onClick={() => setTab(t.key)} className={`shrink-0 border-b-2 py-2.5 text-sm font-medium transition-colors ${tab === t.key ? 'border-accent text-fg' : 'border-transparent text-fg-3 hover:text-fg-2'}`}>{t.label}</button>)}
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-fg-3">{activeAnalytics.eyebrow}</p>
            <div className="mt-1 flex items-end justify-between gap-4"><h3 className="text-xl font-medium text-fg sm:text-2xl">{activeAnalytics.heading}</h3><p className="hidden text-right text-xs text-fg-3 sm:block">{activeAnalytics.description}</p></div>

            <div className="mt-4 grid divide-y divide-line overflow-hidden rounded-xl border border-line bg-canvas sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {activeAnalytics.metrics.map((metric) => <div key={metric.label} className="p-3">
                <div className="flex items-center gap-2 text-xs text-fg-3"><metric.icon className="h-3.5 w-3.5" />{metric.label}</div>
                <p className="mt-1 text-lg font-medium text-fg">{metric.value}</p>
                {metric.change && <p className="text-[11px] text-positive">{metric.change}</p>}
              </div>)}
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-[1.6fr_0.9fr]">
            <div className="rounded-xl border border-line bg-canvas p-4">
              <div className="flex items-center justify-between"><div><h4 className="text-sm font-medium text-fg">{activeAnalytics.chartLabel}</h4><p className="mt-0.5 text-xs text-fg-3">Since this video was published</p></div><span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent-ink">Demo data</span></div>
              <AnalyticsChart points={data.points.map((point, index) => tab === 'engagement' ? Math.max(20, 100 - index * (5 + DEMO_VIDEOS.findIndex((item) => item.id === video.id))) : point)} />
            </div>
              <div className="rounded-xl border border-line bg-canvas p-4"><h4 className="text-sm font-medium text-fg">Quick snapshot</h4><div className="mt-3 grid grid-cols-2 gap-3 text-xs"><div><p className="text-fg-3">Likes</p><p className="mt-0.5 font-medium text-fg">{formatNumber(data.likes)}</p></div><div><p className="text-fg-3">Comments</p><p className="mt-0.5 font-medium text-fg">{formatNumber(data.comments)}</p></div><div><p className="text-fg-3">Retention</p><p className="mt-0.5 font-medium text-fg">{data.retention}%</p></div><div><p className="text-fg-3">Published</p><p className="mt-0.5 font-medium text-fg">{formatDate(video.publishedAt)}</p></div></div><button onClick={onOptimize} className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-accent-ink hover:text-fg"><PenLine className="h-3.5 w-3.5" />Improve with SEO <ExternalLink className="h-3 w-3" /></button></div>
            </div>
          </div>
        </div>
    </div>
  )
}
