'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CornerDownLeft, Lightbulb, PenLine, Play, Search } from 'lucide-react'
import { allItems } from '@/components/layout/nav-items'
import { useChannelVideos } from '@/lib/use-creator'
import { DEMO_CONTENT_IDEAS, isClientDemoMode } from '@/lib/demo-mode'
import { useIdeas } from '@/lib/use-ideas'
import { cn } from '@/lib/utils'

const OPEN_EVENT = 'cf:open-command-palette'
const isDemo = isClientDemoMode()

/** Opens the palette from anywhere, e.g. the search button in the top bar. */
export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT))
}

interface Command {
  id: string
  group: 'Pages' | 'Actions' | 'Videos' | 'Ideas'
  label: string
  hint?: string
  icon: typeof Search
  href: string
  terms: string
}

function matches(command: Command, query: string): boolean {
  const haystack = `${command.label} ${command.terms}`.toLowerCase()
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((token) => haystack.includes(token))
}

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

export function CommandPalette() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const { videos } = useChannelVideos()
  const ideasQuery = useIdeas(!isDemo && open)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      } else if (e.key === '/' && !isTyping(e.target)) {
        e.preventDefault()
        setOpen(true)
      }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_EVENT, onOpen)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    requestAnimationFrame(() => inputRef.current?.focus())
  }, [open])

  const commands = useMemo<Command[]>(() => {
    const ideas = isDemo
      ? DEMO_CONTENT_IDEAS.map((i) => ({ id: i._id, title: i.title }))
      : (ideasQuery.data ?? []).map((i) => ({ id: i._id, title: i.title }))
    return [
      ...allItems.map((item) => ({ id: `page:${item.href}`, group: 'Pages' as const, label: item.label, icon: item.icon, href: item.href, terms: item.keywords ?? '' })),
      { id: 'action:reply', group: 'Actions', label: 'Reply to open questions', icon: CornerDownLeft, href: '/comments', terms: 'comments inbox answer' },
      { id: 'action:script', group: 'Actions', label: 'Write a script', icon: PenLine, href: '/script-studio', terms: 'hook teleprompter' },
      ...videos.slice(0, 50).map((v) => ({ id: `video:${v.id}`, group: 'Videos' as const, label: v.title, hint: 'Diagnose', icon: Play, href: `/video-doctor?video=${encodeURIComponent(v.id)}`, terms: 'video' })),
      ...ideas.map((i) => ({ id: `idea:${i.id}`, group: 'Ideas' as const, label: i.title, hint: 'Open planner', icon: Lightbulb, href: '/content-planner', terms: 'idea' })),
    ]
  }, [videos, ideasQuery.data])

  const results = useMemo(() => {
    const q = query.trim()
    const found = q ? commands.filter((c) => matches(c, q)) : commands.filter((c) => c.group === 'Pages' || c.group === 'Actions')
    const titleAction: Command[] = q
      ? [{ id: 'action:titles', group: 'Actions', label: `Suggest titles for "${q}"`, icon: PenLine, href: `/title-lab?topic=${encodeURIComponent(q)}`, terms: '' }]
      : []
    return [...found.slice(0, 30), ...titleAction]
  }, [commands, query])

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  if (!open) return null

  const run = (command: Command | undefined) => {
    if (!command) return
    setOpen(false)
    router.push(command.href)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); run(results[active]) }
    else if (e.key === 'Escape') setOpen(false)
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/60 px-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div role="dialog" aria-modal="true" aria-label="Search and jump" className="w-full max-w-xl overflow-hidden rounded-xl border border-line-strong bg-card shadow-[0_24px_64px_rgb(0_0_0/0.5)]" onKeyDown={onKeyDown}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 shrink-0 text-fg-3" strokeWidth={1.5} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0) }}
            placeholder="Search pages, videos and ideas"
            aria-label="Search pages, videos and ideas"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-activedescendant={results[active] ? `cmd-${active}` : undefined}
            className="h-12 w-full bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-3"
          />
          <kbd className="meta rounded border border-line px-1.5">Esc</kbd>
        </div>
        <ul ref={listRef} id="command-results" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-fg-3">No matches</li>}
          {results.map((command, index) => {
            const header = index === 0 || results[index - 1].group !== command.group ? command.group : null
            const Icon = command.icon
            return (
              <li key={command.id} role="presentation">
                {header && <p className="px-3 pb-1 pt-3 text-xs text-fg-3 first:pt-1">{header}</p>}
                <button
                  id={`cmd-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={index === active}
                  onMouseMove={() => setActive(index)}
                  onClick={() => run(command)}
                  className={cn('flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm', index === active ? 'bg-raised text-fg' : 'text-fg-2')}
                >
                  <Icon className={cn('h-4 w-4 shrink-0', index === active ? 'text-accent-ink' : 'text-fg-3')} strokeWidth={1.5} />
                  <span className="min-w-0 flex-1 truncate">{command.label}</span>
                  {command.hint && <span className="meta shrink-0">{command.hint}</span>}
                </button>
              </li>
            )
          })}
        </ul>
        <div className="flex gap-4 border-t border-line px-4 py-2 text-xs text-fg-3">
          <span><kbd className="meta">↑↓</kbd> move</span>
          <span><kbd className="meta">Enter</kbd> open</span>
          <span><kbd className="meta">/</kbd> or <kbd className="meta">Ctrl K</kbd> anywhere</span>
        </div>
      </div>
    </div>
  )
}
