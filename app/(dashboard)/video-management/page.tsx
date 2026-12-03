'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createPortal } from 'react-dom'
import {
  Video,
  PenLine,
  Search,
  BarChart3,
  ExternalLink,
} from 'lucide-react'
import { DEMO_VIDEOS, isClientDemoMode } from '@/lib/demo-mode'
import { EmptyState } from '@/components/dashboard/empty-state'
import { VideoThumb } from '@/components/ui/video-thumb'
import type { YouTubeVideo } from '@/types'
import { formatDate, formatNumber, formatDuration } from '@/lib/utils'
import { PageHeader } from '@/components/ui/page-header'
import { LiveAnalyticsModal } from '@/components/video/live-analytics-modal'
import { DemoAnalyticsModal } from '@/components/video/demo-analytics-modal'
import { SeoModal, type SEOResult } from '@/components/video/seo-modal'
import { apiCall } from '@/lib/use-insights'


type VideoItem = YouTubeVideo

const isDemo = isClientDemoMode()

async function fetchVideos(): Promise<VideoItem[]> {
  const res = await fetch('/api/videos')
  const json = await res.json()
  if (!json.success) throw new Error(json.error ?? 'Failed to load videos')
  return json.data
}
export default function VideoManagementPage() {
  const [isMounted, setIsMounted] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [seoModal, setSeoModal] = useState<VideoItem | null>(null)
  const [generating, setGenerating] = useState(false)
  const [seoResult, setSeoResult] = useState<SEOResult | null>(null)
  const [analyticsModal, setAnalyticsModal] = useState<VideoItem | null>(null)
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
  }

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

      {isMounted && analyticsModal && createPortal(
        <DemoAnalyticsModal video={analyticsModal} onClose={() => setAnalyticsModal(null)} onOptimize={() => { setAnalyticsModal(null); handleOptimize(analyticsModal) }} />,
        document.body,
      )}

      {isMounted && liveAnalytics && createPortal(<LiveAnalyticsModal video={liveAnalytics} onClose={() => setLiveAnalytics(null)} onOptimize={() => { setLiveAnalytics(null); handleOptimize(liveAnalytics) }} />, document.body)}

      {seoModal && (
        <SeoModal video={seoModal} loading={generating} result={seoResult} error={seoError} onClose={() => setSeoModal(null)} />
      )}
    </div>
  )
}
