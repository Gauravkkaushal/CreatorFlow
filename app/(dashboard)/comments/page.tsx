'use client'

import { useMemo, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Check, ExternalLink, Heart, Inbox, Loader2, MessageSquare, RefreshCw, Search, Send, Undo2 } from 'lucide-react'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/dashboard/empty-state'
import { CopyButton } from '@/components/ui/copy-button'
import { apiCall } from '@/lib/use-insights'
import { useInboxComments, useStoredState } from '@/lib/use-creator'
import { buildInbox, commentUrl, findSuperfans, matchesFilter, type InboxFilter, type InboxItem } from '@/lib/comments'
import { cn, formatDate, getInitials } from '@/lib/utils'

const FILTERS: { key: InboxFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'questions', label: 'Questions' },
  { key: 'requests', label: 'Video requests' },
  { key: 'negative', label: 'Needs care' },
  { key: 'superfans', label: 'Superfans' },
  { key: 'spam', label: 'Likely spam' },
]

function CommentTags({ item }: { item: InboxItem }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {item.tags.question && <span className="tag">Question</span>}
      {item.tags.request && <span className="tag">Request</span>}
      {item.tags.sentiment === 'negative' && <span className="tag border-negative/30 bg-negative-soft text-negative">Needs care</span>}
      {item.tags.sentiment === 'positive' && <span className="tag">Praise</span>}
      {item.superfan && <span className="tag border-accent-ink/30 bg-accent-soft text-accent-ink">Superfan</span>}
      {item.tags.spam && <span className="tag">Likely spam</span>}
    </span>
  )
}

function ReplyPanel({ item, videoTitle, isDemo, onDone }: { item: InboxItem; videoTitle?: string; isDemo: boolean; onDone: () => void }) {
  const [draft, setDraft] = useState('')
  const drafts = useMutation({
    mutationFn: () => apiCall<{ replies: string[] }>('/api/comments/replies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ comment: item.text, authorName: item.authorName, videoTitle }),
    }),
  })
  const post = useMutation({
    mutationFn: () => apiCall<{ id: string }>('/api/comments/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parentId: item.id, text: draft }),
    }),
    onSuccess: onDone,
  })

  return (
    <div className="surface flex flex-col p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-raised text-xs font-medium text-fg">{getInitials(item.authorName)}</span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-fg">{item.authorName}</p>
          <p className="meta mt-0.5 truncate">{formatDate(item.publishedAt)} · {item.likeCount} likes{videoTitle ? ` · ${videoTitle}` : ''}</p>
        </div>
      </div>
      <p className="mt-4 text-[15px] leading-6 text-fg">{item.text}</p>
      <div className="mt-3"><CommentTags item={item} /></div>

      <div className="mt-6 border-t border-line pt-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-medium text-fg">Reply</h3>
          <button onClick={() => drafts.mutate()} disabled={drafts.isPending} className="btn btn-secondary btn-sm">
            {drafts.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} /> : <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />}
            {drafts.data ? 'New drafts' : 'Draft 3 replies'}
          </button>
        </div>
        {drafts.error && <p className="mt-3 text-[13px] text-negative">{drafts.error.message}</p>}
        {drafts.data && (
          <ul className="mt-3 space-y-2">
            {drafts.data.replies.map((reply) => (
              <li key={reply}>
                <button onClick={() => setDraft(reply)} className={cn('w-full rounded-lg border px-3 py-2.5 text-left text-sm leading-5 transition-colors', draft === reply ? 'border-accent-ink/50 bg-accent-soft text-fg' : 'border-line bg-canvas text-fg-2 hover:border-line-strong hover:text-fg')}>
                  {reply}
                </button>
              </li>
            ))}
          </ul>
        )}
        <label htmlFor="reply-text" className="label mt-4">Your reply</label>
        <textarea id="reply-text" rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Pick a draft above or write your own" className="field resize-y" />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!isDemo && (
            <button onClick={() => post.mutate()} disabled={!draft.trim() || post.isPending} className="btn btn-primary btn-sm">
              {post.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} /> : <Send className="h-3.5 w-3.5" strokeWidth={1.5} />}
              Post on YouTube
            </button>
          )}
          {draft.trim() && <CopyButton text={draft} label="Copy reply" />}
          <a href={commentUrl(item.videoId, item.id)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />Open on YouTube</a>
          <button onClick={onDone} className="btn btn-ghost btn-sm ml-auto"><Check className="h-3.5 w-3.5" strokeWidth={1.5} />Mark done</button>
        </div>
        {post.error && <p className="mt-3 text-[13px] text-negative">{post.error.message}</p>}
        {isDemo && <p className="mt-3 text-[13px] text-fg-3">Demo mode: copy the reply. With your channel connected, it posts straight to YouTube.</p>}
      </div>
    </div>
  )
}

export default function CommentInboxPage() {
  const { comments, videos, isLoading, error, refetch, isDemo } = useInboxComments()
  const [filter, setFilter] = useState<InboxFilter>('all')
  const [query, setQuery] = useState('')
  const [videoId, setVideoId] = useState('all')
  const [showDone, setShowDone] = useState(false)
  const [done, setDone] = useStoredState<string[]>('cf-inbox-done', [])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const replyRef = useRef<HTMLDivElement>(null)
  const select = (id: string) => {
    setSelectedId(id)
    // On narrow screens the reply panel sits below the list
    if (window.innerWidth < 1280) requestAnimationFrame(() => replyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const inbox = useMemo(() => buildInbox(comments), [comments])
  const superfans = useMemo(() => findSuperfans(comments).slice(0, 5), [comments])
  const titleOf = useMemo(() => new Map(videos.map((v) => [v.id, v.title])), [videos])
  const doneSet = useMemo(() => new Set(done), [done])

  const scoped = inbox.filter((item) => (videoId === 'all' || item.videoId === videoId) && (showDone || !doneSet.has(item.id)))
  const counts = Object.fromEntries(FILTERS.map((f) => [f.key, scoped.filter((item) => matchesFilter(item, f.key)).length])) as Record<InboxFilter, number>
  const visible = scoped.filter((item) => matchesFilter(item, filter) && (!query || `${item.text} ${item.authorName}`.toLowerCase().includes(query.toLowerCase())))
  const selected = visible.find((item) => item.id === selectedId) ?? visible[0] ?? null
  const openCount = inbox.filter((item) => !item.tags.spam && !doneSet.has(item.id)).length

  const markDone = (id: string) => {
    setDone((prev) => (prev.includes(id) ? prev : [...prev, id]))
    const index = visible.findIndex((item) => item.id === id)
    setSelectedId(visible[index + 1]?.id ?? visible[index - 1]?.id ?? null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Comment inbox"
        description={<>Reply to the comments that matter first. <span className="meta">{openCount} open</span></>}
        actions={!isDemo && <button onClick={() => refetch()} className="btn btn-secondary"><RefreshCw className="h-4 w-4" strokeWidth={1.5} />Refresh</button>}
      />

      {error ? (
        <EmptyState icon={MessageSquare} title="Could not load comments" description={error.message} />
      ) : isLoading ? (
        <div className="surface flex items-center gap-3 p-6 text-sm text-fg-2"><Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />Loading comments from your latest videos</div>
      ) : inbox.length === 0 ? (
        <EmptyState icon={Inbox} title="No comments yet" description="Comments on your 5 latest videos will show up here, sorted so questions and complaints come first." />
      ) : (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="-mx-1 flex gap-1 overflow-x-auto px-1" role="tablist" aria-label="Filter comments">
              {FILTERS.map((f) => (
                <button key={f.key} role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)} className={cn('flex h-8 shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] transition-colors', filter === f.key ? 'bg-raised text-fg' : 'text-fg-2 hover:bg-raised/60 hover:text-fg')}>
                  {f.label}<span className="meta">{counts[f.key]}</span>
                </button>
              ))}
            </div>
            <div className="flex gap-2 lg:ml-auto">
              <div className="relative min-w-0 flex-1 lg:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-3" strokeWidth={1.5} />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search comments" aria-label="Search comments" className="field pl-9" />
              </div>
              <select value={videoId} onChange={(e) => setVideoId(e.target.value)} aria-label="Filter by video" className="field w-40 shrink-0 lg:w-48">
                <option value="all">All videos</option>
                {videos.filter((v) => inbox.some((item) => item.videoId === v.id)).map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_260px]">
            <div className="surface overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                <p className="meta whitespace-nowrap">{visible.length} · reply first at top</p>
                <label className="flex items-center gap-2 whitespace-nowrap text-[13px] text-fg-3"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} className="accent-[var(--color-accent)]" />Show done</label>
              </div>
              {visible.length === 0 ? (
                <p className="p-6 text-sm text-fg-3">Nothing here. {filter !== 'all' ? 'Try another filter.' : 'You are all caught up.'}</p>
              ) : (
                <ul className="max-h-[640px] divide-y divide-line overflow-y-auto">
                  {visible.map((item) => {
                    const isDone = doneSet.has(item.id)
                    return (
                      <li key={item.id}>
                        <button onClick={() => select(item.id)} className={cn('block w-full px-4 py-3.5 text-left transition-colors', selected?.id === item.id ? 'bg-raised' : 'hover:bg-raised/50', isDone && 'opacity-50')}>
                          <span className="flex items-center justify-between gap-3">
                            <span className="truncate text-[13px] font-medium text-fg">{item.authorName}</span>
                            <span className="meta flex shrink-0 items-center gap-1"><Heart className="h-3 w-3" strokeWidth={1.5} />{item.likeCount}</span>
                          </span>
                          <span className="mt-1 line-clamp-2 block text-sm leading-5 text-fg-2">{item.text}</span>
                          <span className="mt-2 block"><CommentTags item={item} /></span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <div ref={replyRef} className="scroll-mt-4">
              {selected ? (
                doneSet.has(selected.id) ? (
                  <div className="surface p-5">
                    <p className="text-sm text-fg-2">Marked as done.</p>
                    <button onClick={() => setDone((prev) => prev.filter((id) => id !== selected.id))} className="btn btn-secondary btn-sm mt-3"><Undo2 className="h-3.5 w-3.5" strokeWidth={1.5} />Move back to open</button>
                  </div>
                ) : (
                  <ReplyPanel key={selected.id} item={selected} videoTitle={titleOf.get(selected.videoId)} isDemo={isDemo} onDone={() => markDone(selected.id)} />
                )
              ) : (
                <div className="surface p-6 text-sm text-fg-3">Pick a comment to reply.</div>
              )}
            </div>

            <aside className="surface h-fit p-5">
              <SectionHeader title="Superfans" caption="Viewers who comment again and again" />
              {superfans.length === 0 ? (
                <p className="mt-4 text-[13px] text-fg-3">No repeat commenters yet.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {superfans.map((fan) => (
                    <li key={fan.name} className="flex items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-raised text-[11px] font-medium text-fg">{getInitials(fan.name)}</span>
                      <span className="min-w-0 flex-1 truncate text-[13px] text-fg">{fan.name}</span>
                      <span className="meta">{fan.comments}×</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-5 border-t border-line pt-4 text-[13px] leading-5 text-fg-3">A reply to a regular, or a shout-out in your next video, turns them into your loudest supporters.</p>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
