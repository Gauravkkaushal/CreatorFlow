'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createPortal } from 'react-dom'
import {
  Video,
  Eye,
  ThumbsUp,
  PenLine,
  Tag,
  FileText,
  X,
  TrendingUp,
  Clock,
  CheckCircle2,
  Search,
  BarChart3,
  Users,
  MousePointerClick,
  Gauge,
  ExternalLink,
} from 'lucide-react'
import { DEMO_VIDEOS, isClientDemoMode } from '@/lib/demo-mode'
import { EmptyState } from '@/components/dashboard/empty-state'
import { VideoThumb } from '@/components/ui/video-thumb'
import type { YouTubeVideo } from '@/types'
import { formatDate, formatNumber, formatDuration } from '@/lib/utils'
import { PageHeader } from '@/components/ui/page-header'
import { LiveAnalyticsModal } from '@/components/video/live-analytics-modal'
import { apiCall } from '@/lib/use-insights'

// ─── SEO result type ─────────────────────────────────────────────────────────
interface SEOResult {
  titles: string[]
  tags: string[]
  description: string
}

type VideoItem = YouTubeVideo

const isDemo = isClientDemoMode()

async function fetchVideos(): Promise<VideoItem[]> {
  const res = await fetch('/api/videos')
  const json = await res.json()
  if (!json.success) throw new Error(json.error ?? 'Failed to load videos')
  return json.data
}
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

export default function VideoManagementPage() {
  const [isMounted, setIsMounted] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [seoModal, setSeoModal] = useState<VideoItem | null>(null)
  const [generating, setGenerating] = useState(false)
  const [seoResult, setSeoResult] = useState<SEOResult | null>(null)
  const [activeTab, setActiveTab] = useState<'titles' | 'tags' | 'description'>('titles')
  const [analyticsModal, setAnalyticsModal] = useState<VideoItem | null>(null)
  const [analyticsTab, setAnalyticsTab] = useState<AnalyticsTab>('overview')
  const [liveAnalytics, setLiveAnalytics] = useState<VideoItem | null>(null)
  const [seoError, setSeoError] = useState<string | null>(null)

  // Demo mode has no session, so it shows the sample videos instead of calling the protected API.
  // Reading them directly (not through the query) lets the server render the library with no loading state.
  const videosQuery = useQuery({
    queryKey: ['videos'],
    queryFn: fetchVideos,
    enabled: !isDemo,
  })
  const videos: VideoItem[] = isDemo ? (DEMO_VIDEOS as VideoItem[]) : (videosQuery.data ?? [])
  const isLoading = !isDemo && videosQuery.isLoading
  const error = isDemo ? null : videosQuery.error

  useEffect(() => setIsMounted(true), [])

  const filteredVideos = videos.filter((v) =>
    !searchQuery || v.title.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleOptimize = (video: VideoItem) => {
    setSeoModal(video)
    setGenerating(true)
    setSeoResult(null)
    setSeoError(null)
    setActiveTab('titles')
    if (!isDemo) {
      // Live mode: real AI suggestions from the video's own title, description and tags
      apiCall<SEOResult>('/api/videos/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId: video.id, title: video.title, currentDescription: video.description, currentTags: video.tags }),
      })
        .then(setSeoResult)
        .catch((err: Error) => setSeoError(err.message))
        .finally(() => setGenerating(false))
      return
    }
    setTimeout(() => {
      setGenerating(false)
      setSeoResult({
        titles: [
          `${video.title} (Complete Guide ${new Date().getFullYear()})`,
          `How to Master ${video.title.split(' ').slice(0, 3).join(' ')} — Full Tutorial`,
          `${video.title.split(' ').slice(0, 3).join(' ')} for Beginners | Step-by-Step`,
          `${video.title} — Everything You Need to Know`,
        ],
        tags: ['programming', 'tutorial', 'webdev', 'javascript', 'nodejs', 'coding',
          video.title.toLowerCase().split(' ').slice(0, 3).join(''), 'developer', 'tech', String(new Date().getFullYear())],
        description: `In this comprehensive tutorial, I cover everything about ${video.title}.

Whether you're a beginner just starting out or an experienced developer looking to level up, this video has something for everyone.

🕐 TIMESTAMPS
0:00 - Introduction
2:30 - Core Concepts
8:00 - Live Demo
22:00 - Common Mistakes
28:00 - Q&A

📌 KEY TOPICS COVERED:
• Core fundamentals and theory
• Practical implementation walkthrough
• Real-world use cases and examples
• Best practices and performance tips

🔔 SUBSCRIBE for weekly tech tutorials!
👍 LIKE if you found this helpful!
💬 COMMENT your questions below!

#webdev #programming #tutorial #javascript`,
      })
    }, 2000)
  }

  const openAnalytics = (video: VideoItem) => {
    if (!isDemo) return setLiveAnalytics(video)
    setAnalyticsModal(video)
    setAnalyticsTab('overview')
  }

  const getThumbnailConcepts = (title: string) => [
    `Split-screen: Code on left, result on right — bold "${title.split(' ').slice(0, 3).join(' ')}" text`,
    `Dark theme terminal screenshot with bold red title overlay`,
    `Face + code editor split with arrow pointing to key section, orange "COMPLETE GUIDE" stamp`,
  ]

  return (
    <div className="space-y-8">
      <PageHeader
        title="Video library"
        description="Your published videos, with search suggestions for each one"
        actions={
          <>
        <div className="flex items-center gap-2">
          {isDemo && (
            <span className="tag">Demo data</span>
          )}
        </div>
          </>
        }
      />

      <dl className="grid grid-cols-3 gap-4">
        {[
          { label: 'Published videos', value: videos.length.toString() },
          { label: 'Total views', value: formatNumber(videos.reduce((s, v) => s + (v.viewCount ?? 0), 0)) },
          { label: 'Total likes', value: formatNumber(videos.reduce((s, v) => s + (v.likeCount ?? 0), 0)) },
        ].map((stat) => (
          <div key={stat.label} className="surface flex flex-col-reverse gap-2 p-5">
            <dt className="text-[13px] text-fg-3">{stat.label}</dt>
            <dd className="text-[28px] font-medium leading-none text-fg tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-3" strokeWidth={1.5} />
        <input
          type="search"
          aria-label="Search videos"
          placeholder="Search videos"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="field pl-9"
        />
      </div>

      {isLoading && (
        <div role="status" className="surface flex items-center justify-center gap-3 py-12 text-sm text-fg-2">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-line-strong border-t-fg-2" /> Loading your videos
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-negative/30 bg-negative-soft px-5 py-4 text-sm text-fg">
          {error.message} {error.message.includes('sign in') && <a href="/auth/signin" className="font-medium text-accent-ink underline underline-offset-2">Sign in</a>}
        </div>
      )}
      {!isLoading && !error && videos.length === 0 && (
        <EmptyState icon={Video} title="No videos yet" description="Videos you upload to your YouTube channel will show up here." />
      )}
      {filteredVideos.length > 0 && (
        <ul className="surface divide-y divide-line overflow-hidden">
          {filteredVideos.map((video) => {
            const engagementRate = video.viewCount
              ? (((video.likeCount ?? 0) + (video.commentCount ?? 0)) / video.viewCount * 100).toFixed(1)
              : '0'
            return (
              <li key={video.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-lg border border-line sm:w-48">
                  <VideoThumb src={video.thumbnailUrl} title={video.title} />
                  {video.duration && (
                    <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[11px] text-fg tabular-nums">
                      {formatDuration(video.duration)}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="line-clamp-2 text-[15px] leading-6 text-fg">{video.title}</h3>
                  <p className="meta mt-1">
                    {formatDate(video.publishedAt)} · {video.privacyStatus}
                  </p>
                  <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
                    {[
                      { value: formatNumber(video.viewCount ?? 0), label: 'views' },
                      { value: formatNumber(video.likeCount ?? 0), label: 'likes' },
                      { value: formatNumber(video.commentCount ?? 0), label: 'comments' },
                      { value: `${engagementRate}%`, label: 'engagement' },
                    ].map((stat) => (
                      <div key={stat.label} className="flex items-baseline gap-1.5">
                        <dd className="font-mono text-fg tabular-nums">{stat.value}</dd>
                        <dt className="text-fg-3">{stat.label}</dt>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <button onClick={() => handleOptimize(video)} className="btn btn-secondary btn-sm">
                    <PenLine className="h-3.5 w-3.5" strokeWidth={1.5} /> Improve title and tags
                  </button>
                  {/* Demo: simulated numbers. Live: YouTube Analytics API for this video */}
                  <button onClick={() => openAnalytics(video)} className="btn btn-ghost btn-sm">
                    <BarChart3 className="h-3.5 w-3.5" strokeWidth={1.5} /> Analytics
                  </button>
                  <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm" aria-label={`Watch ${video.title} on YouTube`}>
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </a>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {/* YouTube Studio-style video analytics */}
      {isMounted && analyticsModal && createPortal((() => {
        const data = getVideoAnalytics(analyticsModal)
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
        const activeAnalytics = tabContent[analyticsTab]
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={(event) => event.target === event.currentTarget && setAnalyticsModal(null)}>
              <div className="w-full max-w-5xl overflow-hidden rounded-xl border border-line bg-card">
                <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5 sm:px-6">
                  <div className="flex min-w-0 gap-3">
                    <div className="h-11 w-20 shrink-0 overflow-hidden rounded-md"><VideoThumb src={analyticsModal.thumbnailUrl} title={analyticsModal.title} className="p-1.5 [&>span:last-child]:text-[9px]" /></div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-accent-ink">Video analytics</p>
                      <h2 className="mt-0.5 truncate text-base font-medium text-fg sm:text-lg">{analyticsModal.title}</h2>
                    </div>
                  </div>
                  <button onClick={() => setAnalyticsModal(null)} className="rounded-lg p-1 text-fg-3 hover:bg-raised hover:text-fg" aria-label="Close analytics"><X className="h-5 w-5" /></button>
                </div>

                <div className="flex gap-5 overflow-x-auto border-b border-line px-5 sm:px-6">
                  {ANALYTICS_TABS.map((tab) => <button key={tab.key} onClick={() => setAnalyticsTab(tab.key)} className={`shrink-0 border-b-2 py-2.5 text-sm font-medium transition-colors ${analyticsTab === tab.key ? 'border-accent text-fg' : 'border-transparent text-fg-3 hover:text-fg-2'}`}>{tab.label}</button>)}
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
                    <AnalyticsChart points={data.points.map((point, index) => analyticsTab === 'engagement' ? Math.max(20, 100 - index * (5 + DEMO_VIDEOS.findIndex((item) => item.id === analyticsModal.id))) : point)} />
                  </div>
                    <div className="rounded-xl border border-line bg-canvas p-4"><h4 className="text-sm font-medium text-fg">Quick snapshot</h4><div className="mt-3 grid grid-cols-2 gap-3 text-xs"><div><p className="text-fg-3">Likes</p><p className="mt-0.5 font-medium text-fg">{formatNumber(data.likes)}</p></div><div><p className="text-fg-3">Comments</p><p className="mt-0.5 font-medium text-fg">{formatNumber(data.comments)}</p></div><div><p className="text-fg-3">Retention</p><p className="mt-0.5 font-medium text-fg">{data.retention}%</p></div><div><p className="text-fg-3">Published</p><p className="mt-0.5 font-medium text-fg">{formatDate(analyticsModal.publishedAt)}</p></div></div><button onClick={() => { setAnalyticsModal(null); handleOptimize(analyticsModal) }} className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-accent-ink hover:text-fg"><PenLine className="h-3.5 w-3.5" />Improve with SEO <ExternalLink className="h-3 w-3" /></button></div>
                  </div>
                </div>
              </div>
          </div>
        )
      })(), document.body)}

      {isMounted && liveAnalytics && createPortal(<LiveAnalyticsModal video={liveAnalytics} onClose={() => setLiveAnalytics(null)} onOptimize={() => { setLiveAnalytics(null); handleOptimize(liveAnalytics) }} />, document.body)}

      {/* SEO Modal */}
      {seoModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setSeoModal(null)}>
          <div className="bg-card border border-line rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-line">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-raised rounded-lg flex items-center justify-center">
                  <PenLine className="w-4 h-4 text-fg" strokeWidth={1.5} />
                </div>
                <div>
                  <h2 className="text-base font-medium text-fg">AI SEO optimizer</h2>
                  <p className="text-xs text-fg-3 truncate max-w-sm">{seoModal.title}</p>
                </div>
              </div>
              <button onClick={() => setSeoModal(null)} className="text-fg-3 hover:text-fg-2">
                <X className="w-5 h-5" />
              </button>
            </div>

            {seoError ? (
              <div role="alert" className="m-5 rounded-xl border border-negative/30 bg-negative-soft px-4 py-3 text-sm text-fg">{seoError}</div>
            ) : generating ? (
              <div className="flex flex-col items-center justify-center h-52 gap-3">
                <div className="w-10 h-10 border-4 border-line-strong border-t-fg-2 rounded-full animate-spin" />
                <p className="text-sm text-fg-3">Optimizing for search rankings</p>
              </div>
            ) : seoResult ? (
              <>
                {/* Tabs */}
                <div className="flex border-b border-line">
                  {([
                    { key: 'titles' as const, label: 'Title Suggestions', icon: FileText },
                    { key: 'tags' as const, label: 'Tags', icon: Tag },
                    { key: 'description' as const, label: 'Description', icon: FileText },
                  ]).map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      onClick={() => setActiveTab(key)}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-medium transition-colors ${
                        activeTab === key
                          ? 'text-accent-ink border-b-2 border-line-strong bg-raised'
                          : 'text-fg-3 hover:text-fg'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={1.5} /> {label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto p-5">
                  {activeTab === 'titles' && (
                    <div className="space-y-2">
                      <p className="text-xs text-fg-3 mb-3">AI-generated SEO-optimized title alternatives:</p>
                      {seoResult.titles.map((title, i) => (
                        <div key={i} className="flex items-center gap-3 p-3 border border-line rounded-xl hover:border-line-strong hover:bg-raised group transition-colors">
                          <span className="w-6 h-6 bg-raised rounded-full flex items-center justify-center text-fg text-xs font-medium shrink-0">{i + 1}</span>
                          <p className="text-sm text-fg flex-1">{title}</p>
                          <button
                            onClick={() => navigator.clipboard.writeText(title)}
                            className="opacity-0 group-hover:opacity-100 px-2 py-1 text-xs text-accent-ink hover:bg-raised rounded-lg transition-colors"
                          >
                            Copy
                          </button>
                        </div>
                      ))}
                      {/* Thumbnail concepts */}
                      <div className="mt-4 p-4 bg-raised border border-line-strong rounded-xl">
                        <h4 className="text-xs font-medium text-accent-ink mb-2">🖼 A/B Thumbnail Concepts</h4>
                        <div className="space-y-1.5">
                          {getThumbnailConcepts(seoModal.title).map((concept, i) => (
                            <p key={i} className="text-xs text-accent-ink">{i + 1}. {concept}</p>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                  {activeTab === 'tags' && (
                    <div>
                      <p className="text-xs text-fg-3 mb-3">Optimized YouTube tags for discoverability:</p>
                      <div className="flex flex-wrap gap-2">
                        {seoResult.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-raised text-accent-ink text-xs font-medium rounded-full border border-line-strong"
                          >
                            <Tag className="w-2.5 h-2.5" /> {tag}
                          </span>
                        ))}
                      </div>
                      <button
                        onClick={() => navigator.clipboard.writeText(seoResult.tags.join(', '))}
                        className="mt-4 inline-flex items-center gap-1.5 px-3 py-2 bg-accent hover:bg-accent-hover text-white text-xs font-medium rounded-lg transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Copy All Tags
                      </button>
                    </div>
                  )}
                  {activeTab === 'description' && (
                    <div>
                      <p className="text-xs text-fg-3 mb-3">Optimized YouTube description with timestamps and CTAs:</p>
                      <textarea
                        className="w-full h-64 px-3 py-2.5 text-xs text-fg border border-line rounded-lg focus:outline-none resize-none font-mono"
                        value={seoResult.description}
                        readOnly
                      />
                      <button
                        onClick={() => navigator.clipboard.writeText(seoResult.description)}
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-2 bg-accent hover:bg-accent-hover text-white text-xs font-medium rounded-lg transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Copy Description
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : null}

            <div className="p-5 border-t border-line">
              <button onClick={() => setSeoModal(null)} className="w-full px-4 py-2.5 border border-line text-sm text-fg-2 rounded-lg hover:bg-raised transition-colors">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
