'use client'

import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Loader2, Scissors } from 'lucide-react'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/dashboard/empty-state'
import { CopyButton } from '@/components/ui/copy-button'
import { VideoThumb } from '@/components/ui/video-thumb'
import { apiCall } from '@/lib/use-insights'
import { useChannelVideos, useInboxComments } from '@/lib/use-creator'
import { tagComment } from '@/lib/comments'
import { PLATFORM_LIMITS, type RepurposeOutput } from '@/lib/creator-templates'
import { cn, formatDate, formatNumber } from '@/lib/utils'

function Count({ text, limit }: { text: string; limit: number }) {
  return <span className={cn('meta', text.length > limit && 'text-negative')}>{text.length}/{limit}</span>
}

function Piece({ title, text, limit, children }: { title: string; text: string; limit: number; children?: React.ReactNode }) {
  return (
    <section className="surface flex flex-col p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-fg">{title}</h2>
        <div className="flex items-center gap-2"><Count text={text} limit={limit} /><CopyButton text={text} /></div>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-fg-2">{text}</p>
      {children}
    </section>
  )
}

export default function RepurposePage() {
  const { videos, isLoading } = useChannelVideos()
  const { comments } = useInboxComments()
  const [videoId, setVideoId] = useState<string | null>(null)

  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.search).get('video')
    if (fromLink) setVideoId(fromLink)
  }, [])

  const video = videos.find((v) => v.id === videoId) ?? videos[0]
  const questions = video ? comments.filter((c) => c.videoId === video.id && tagComment(c.text).question).sort((a, b) => b.likeCount - a.likeCount).map((c) => c.text) : []

  const result = useMutation({
    mutationFn: () => apiCall<RepurposeOutput>('/api/ai/repurpose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: video?.title, description: video?.description, questions: questions.slice(0, 5), keywords: video?.tags?.slice(0, 8) }),
    }),
  })

  const pickVideo = (id: string) => {
    setVideoId(id)
    result.reset()
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Repurpose" description="One long video becomes three Shorts, a community post and posts for X and Instagram." />

      {isLoading ? (
        <div className="surface flex items-center gap-3 p-6 text-sm text-fg-2"><Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />Loading your videos</div>
      ) : !video ? (
        <EmptyState icon={Scissors} title="No videos yet" description="Once you publish a video, you can turn it into Shorts and posts here." />
      ) : (
        <>
          <div className="surface flex flex-col gap-4 p-4 md:flex-row md:items-center">
            <span className="hidden h-14 w-24 shrink-0 overflow-hidden rounded-md md:block"><VideoThumb src={video.thumbnailUrl} title={video.title} className="p-1.5 [&>span:last-child]:text-[9px]" /></span>
            <div className="min-w-0 flex-1">
              <label htmlFor="video-select" className="label">Video</label>
              <select id="video-select" value={video.id} onChange={(e) => pickVideo(e.target.value)} className="field">
                {videos.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
              </select>
              <p className="meta mt-1.5">{formatNumber(video.viewCount ?? 0)} views · {formatDate(video.publishedAt)} · {questions.length} viewer questions to use</p>
            </div>
            <button onClick={() => result.mutate()} disabled={result.isPending} className="btn btn-primary shrink-0">
              {result.isPending ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : <Scissors className="h-4 w-4" strokeWidth={1.5} />}
              {result.data ? 'Make new versions' : 'Repurpose this video'}
            </button>
          </div>

          {result.error && <p className="text-[13px] text-negative">{result.error.message}</p>}

          {result.data && (
            <div className="space-y-6">
              <div>
                <SectionHeader title="Shorts" caption="Cut these from the long video, vertical, under 60 seconds" />
                <div className="mt-3 grid gap-3 md:grid-cols-3">
                  {result.data.shorts.map((short, index) => (
                    <section key={short.hook} className="surface flex flex-col p-4">
                      <span className="meta">Short {String(index + 1).padStart(2, '0')}</span>
                      <p className="mt-2 text-[15px] font-medium leading-6 text-fg">{short.hook}</p>
                      <p className="mt-2 flex-1 text-[13px] leading-5 text-fg-2">{short.angle}</p>
                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                        <p className="min-w-0 truncate text-[13px] text-fg-3" title={short.caption}>{short.caption}</p>
                        <CopyButton text={short.caption} label="Title" />
                      </div>
                    </section>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-3">
                <Piece title="Community post" text={result.data.communityPost.text} limit={PLATFORM_LIMITS.community}>
                  {result.data.communityPost.pollOptions.length > 0 && (
                    <ul className="mt-4 space-y-1.5">
                      {result.data.communityPost.pollOptions.map((option) => <li key={option} className="rounded-md border border-line px-3 py-1.5 text-[13px] text-fg-2">{option}</li>)}
                    </ul>
                  )}
                </Piece>
                <Piece title="X post" text={result.data.xPost} limit={PLATFORM_LIMITS.x} />
                <Piece title="Instagram caption" text={result.data.instagramCaption} limit={PLATFORM_LIMITS.instagram} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
