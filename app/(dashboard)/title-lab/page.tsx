'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ImagePlus, Loader2, Monitor, Moon, Smartphone, Sun, Trash2, WandSparkles } from 'lucide-react'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { VideoThumb } from '@/components/ui/video-thumb'
import { CopyButton } from '@/components/ui/copy-button'
import { apiCall } from '@/lib/use-insights'
import { useChannelVideos, useMyChannel } from '@/lib/use-creator'
import { DEMO_CHANNEL } from '@/lib/demo-mode'
import { scoreTitle, scoreTone, truncateTitle, TITLE_LIMITS, type CheckStatus } from '@/lib/title-score'
import { cn, formatNumber, getInitials } from '@/lib/utils'

const TONE_CLASS = { good: 'text-positive', warn: 'text-caution', bad: 'text-negative' } as const
const DOT_CLASS: Record<CheckStatus, string> = { good: 'bg-positive', warn: 'bg-caution', bad: 'bg-negative' }

interface Thumb { id: string; url: string; name: string }

function ScoreBadge({ score }: { score: number }) {
  return <span className={cn('font-mono text-sm tabular-nums', TONE_CLASS[scoreTone(score)])}>{score}</span>
}

/** One video card as YouTube draws it, in the chosen theme and surface. */
function FeedCard({ title, thumb, channel, views, theme, layout, highlight }: { title: string; thumb?: string; channel: string; views: string; theme: 'dark' | 'light'; layout: 'desktop' | 'phone'; highlight?: boolean }) {
  const dark = theme === 'dark'
  const titleColor = dark ? 'text-[#f1f1f1]' : 'text-[#0f0f0f]'
  const metaColor = dark ? 'text-[#aaaaaa]' : 'text-[#606060]'
  const shown = truncateTitle(title || 'Your title appears here', layout === 'phone' ? TITLE_LIMITS.mobileFeed : TITLE_LIMITS.desktopFeed)
  return (
    <div className={cn('min-w-0', highlight && 'rounded-xl ring-1 ring-accent-ink/60 ring-offset-4', highlight && (dark ? 'ring-offset-[#0f0f0f]' : 'ring-offset-white'))}>
      <div className="aspect-video w-full overflow-hidden rounded-xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {thumb ? <img src={thumb} alt="" className="h-full w-full object-cover" /> : <VideoThumb title={title || 'Your video'} />}
      </div>
      <div className="mt-2.5 flex gap-2.5">
        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-medium', dark ? 'bg-[#272727] text-[#f1f1f1]' : 'bg-[#e5e5e5] text-[#0f0f0f]')}>{getInitials(channel)}</span>
        <div className="min-w-0">
          <p className={cn('line-clamp-2 text-[14px] font-medium leading-5', titleColor)}>{shown}</p>
          <p className={cn('mt-1 text-[12px] leading-4', metaColor)}>{channel}</p>
          <p className={cn('text-[12px] leading-4', metaColor)}>{views}</p>
        </div>
      </div>
    </div>
  )
}

export default function TitleLabPage() {
  const { videos, isDemo } = useChannelVideos()
  const { channel: myChannel } = useMyChannel()
  const [topic, setTopic] = useState('')
  const [keyword, setKeyword] = useState('')
  const [language, setLanguage] = useState<'english' | 'hinglish'>('english')
  const [title, setTitle] = useState('')
  const [thumbs, setThumbs] = useState<Thumb[]>([])
  const [activeThumb, setActiveThumb] = useState<string | null>(null)
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [layout, setLayout] = useState<'desktop' | 'phone'>('desktop')
  const fileInput = useRef<HTMLInputElement>(null)
  const thumbsRef = useRef<Thumb[]>([])
  useEffect(() => { thumbsRef.current = thumbs }, [thumbs])

  // Prefill from links like /title-lab?topic=... (competitor tracker, command palette)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const fromLink = params.get('topic')
    if (fromLink) {
      setTopic(fromLink.slice(0, 200))
      setTitle(fromLink.slice(0, 100))
    }
  }, [])
  useEffect(() => () => thumbsRef.current.forEach((t) => URL.revokeObjectURL(t.url)), [])

  const ideas = useMutation({
    mutationFn: () => apiCall<{ titles: string[] }>('/api/ai/titles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, keyword, language }),
    }),
  })

  const result = useMemo(() => scoreTitle(title, keyword), [title, keyword])
  const ranked = useMemo(
    () => (ideas.data?.titles ?? []).map((t) => ({ title: t, score: scoreTitle(t, keyword).score })).sort((a, b) => b.score - a.score),
    [ideas.data, keyword]
  )

  const addThumbs = (files: FileList | null) => {
    if (!files) return
    const added = Array.from(files)
      .filter((f) => f.type.startsWith('image/') && f.size < 8 * 1024 * 1024)
      .slice(0, 3 - thumbs.length)
      .map((f) => ({ id: `${f.name}-${f.lastModified}-${Math.random().toString(36).slice(2, 7)}`, url: URL.createObjectURL(f), name: f.name }))
    if (!added.length) return
    setThumbs((prev) => [...prev, ...added])
    setActiveThumb(added[0].id)
  }
  const removeThumb = (id: string) => {
    const target = thumbs.find((t) => t.id === id)
    if (target) URL.revokeObjectURL(target.url)
    setThumbs((prev) => prev.filter((t) => t.id !== id))
    if (activeThumb === id) setActiveThumb(null)
  }

  const current = thumbs.find((t) => t.id === activeThumb) ?? thumbs[0]
  const neighbours = videos.slice(0, layout === 'phone' ? 2 : 3)
  const channelName = isDemo ? DEMO_CHANNEL.channelTitle : myChannel?.channelTitle ?? 'Your channel'
  const dark = theme === 'dark'

  return (
    <div className="space-y-6">
      <PageHeader title="Title and thumbnail lab" description="Write the title, score it, and see it in the feed before you publish." />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-6">
          <section className="surface p-5">
            <SectionHeader title="Your title" caption="Every point in the score has a reason below" action={<ScoreBadge score={result.score} />} />
            <label htmlFor="title-input" className="sr-only">Video title</label>
            <textarea id="title-input" rows={2} maxLength={TITLE_LIMITS.max} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Type a title, or pick one of the suggestions" className="field mt-4 resize-none text-[15px]" />
            <div className="mt-2 flex items-center justify-between">
              <p className="meta">{title.length}/{TITLE_LIMITS.max} · phones cut at ~{TITLE_LIMITS.mobileFeed}</p>
              {title.trim() && <CopyButton text={title.trim()} />}
            </div>
            <div className="mt-3">
              <label htmlFor="keyword-input" className="label">Search keyword (optional)</label>
              <input id="keyword-input" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="e.g. jwt authentication" className="field" />
            </div>
            <ul className="mt-5 space-y-2.5 border-t border-line pt-4">
              {result.checks.map((check) => (
                <li key={check.id} className="flex gap-3 text-[13px] leading-5">
                  <span className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', DOT_CLASS[check.status])} />
                  <span><span className="text-fg">{check.label}.</span> <span className="text-fg-2">{check.detail}</span></span>
                </li>
              ))}
            </ul>
          </section>

          <section className="surface p-5">
            <SectionHeader title="Title ideas" caption="10 angles on the same video, best score first" />
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
              <div>
                <label htmlFor="topic-input" className="label">What is the video about?</label>
                <input id="topic-input" value={topic} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && topic.trim() && ideas.mutate()} placeholder="e.g. JWT authentication in Node.js" className="field" />
              </div>
              <div>
                <label htmlFor="language-input" className="label">Language</label>
                <select id="language-input" value={language} onChange={(e) => setLanguage(e.target.value as 'english' | 'hinglish')} className="field">
                  <option value="english">English</option>
                  <option value="hinglish">Hinglish</option>
                </select>
              </div>
            </div>
            <button onClick={() => ideas.mutate()} disabled={!topic.trim() || ideas.isPending} className="btn btn-primary mt-4">
              {ideas.isPending ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : <WandSparkles className="h-4 w-4" strokeWidth={1.5} />}
              Suggest titles
            </button>
            {ideas.error && <p className="mt-3 text-[13px] text-negative">{ideas.error.message}</p>}
            {ranked.length > 0 && (
              <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
                {ranked.map((idea) => (
                  <li key={idea.title}>
                    <button onClick={() => setTitle(idea.title)} className={cn('flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-raised', title === idea.title ? 'bg-raised text-fg' : 'text-fg-2')}>
                      <span className="min-w-0 flex-1">{idea.title}</span>
                      <ScoreBadge score={idea.score} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="surface h-fit p-5">
          <SectionHeader
            title="Feed preview"
            caption="Your video next to your other uploads, as viewers see it"
            action={
              <div className="flex gap-1">
                <button onClick={() => setLayout('desktop')} aria-pressed={layout === 'desktop'} aria-label="Desktop" className={cn('flex h-8 w-8 items-center justify-center rounded-lg transition-colors', layout === 'desktop' ? 'bg-raised text-fg' : 'text-fg-3 hover:text-fg')}><Monitor className="h-4 w-4" strokeWidth={1.5} /></button>
                <button onClick={() => setLayout('phone')} aria-pressed={layout === 'phone'} aria-label="Phone" className={cn('flex h-8 w-8 items-center justify-center rounded-lg transition-colors', layout === 'phone' ? 'bg-raised text-fg' : 'text-fg-3 hover:text-fg')}><Smartphone className="h-4 w-4" strokeWidth={1.5} /></button>
                <button onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={dark ? 'Show light theme' : 'Show dark theme'} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-3 transition-colors hover:text-fg">{dark ? <Sun className="h-4 w-4" strokeWidth={1.5} /> : <Moon className="h-4 w-4" strokeWidth={1.5} />}</button>
              </div>
            }
          />

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {thumbs.map((t, index) => (
              <div key={t.id} className={cn('group relative h-14 w-24 overflow-hidden rounded-md border', current?.id === t.id ? 'border-accent-ink' : 'border-line')}>
                <button onClick={() => setActiveThumb(t.id)} className="h-full w-full" aria-label={`Preview thumbnail ${String.fromCharCode(65 + index)}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.url} alt="" className="h-full w-full object-cover" />
                </button>
                <span className="meta absolute left-1 top-1 rounded bg-black/70 px-1 text-[10px] text-white">{String.fromCharCode(65 + index)}</span>
                <button onClick={() => removeThumb(t.id)} aria-label={`Remove thumbnail ${String.fromCharCode(65 + index)}`} className="absolute right-1 top-1 rounded bg-black/70 p-0.5 text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"><Trash2 className="h-3 w-3" strokeWidth={1.5} /></button>
              </div>
            ))}
            {thumbs.length < 3 && (
              <button onClick={() => fileInput.current?.click()} className="flex h-14 w-24 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-line-strong text-[11px] text-fg-3 transition-colors hover:border-accent-ink/50 hover:text-fg">
                <ImagePlus className="h-4 w-4" strokeWidth={1.5} />{thumbs.length ? 'Add another' : 'Add thumbnail'}
              </button>
            )}
            <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addThumbs(e.target.files); e.target.value = '' }} />
            <p className="w-full text-[13px] text-fg-3 sm:ml-2 sm:w-auto">Up to 3 to compare. Images stay on your device.</p>
          </div>

          <div className={cn('mt-5 rounded-xl p-5 transition-colors', dark ? 'bg-[#0f0f0f]' : 'bg-white')}>
            <div className={cn('mx-auto grid gap-x-4 gap-y-7', layout === 'phone' ? 'max-w-[360px] grid-cols-1' : 'grid-cols-2')}>
              <FeedCard title={title} thumb={current?.url} channel={channelName} views="New · just now" theme={theme} layout={layout} highlight />
              {neighbours.map((video) => (
                <FeedCard key={video.id} title={video.title} thumb={video.thumbnailUrl || undefined} channel={channelName} views={`${formatNumber(video.viewCount ?? 0)} views`} theme={theme} layout={layout} />
              ))}
            </div>
          </div>
          <p className="mt-3 text-[13px] leading-5 text-fg-3">Squint at the preview. If your thumbnail does not stand out from your own uploads, it will not stand out in a viewer&apos;s feed either. Big face, 3 words or fewer, one clear subject.</p>
        </section>
      </div>
    </div>
  )
}
