'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, FlipHorizontal, Minus, Pause, Play, Plus, Save, ScrollText, Trash2, X } from 'lucide-react'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { CopyButton } from '@/components/ui/copy-button'
import { DEMO_CONTENT_IDEAS, DEMO_TOPICS, isClientDemoMode } from '@/lib/demo-mode'
import { useIdeas, useUpdateIdea } from '@/lib/use-ideas'
import { useInboxComments, useStoredState } from '@/lib/use-creator'
import { checkHook, countWords, draftSections, formatClock, HOOK_FORMULAS, PACES, speakingSeconds, type ScriptSection } from '@/lib/script'
import { topicOf } from '@/lib/creator-templates'
import { cn } from '@/lib/utils'

const isDemo = isClientDemoMode()

interface ScriptIdea {
  id: string
  title: string
  outline: string[]
  keywords: string[]
  hook?: string
  cta?: string
  question?: string
}

const BLANK: ScriptIdea = { id: 'blank', title: 'Untitled video', outline: [], keywords: [] }

function demoIdeas(): ScriptIdea[] {
  return DEMO_CONTENT_IDEAS.map((idea) => ({
    id: idea._id,
    title: idea.title,
    outline: idea.outline,
    keywords: idea.keywords,
    question: DEMO_TOPICS.find((t) => t._id === idea.sourceTopicId)?.commonQuestions[0],
  }))
}

function Teleprompter({ text, wpm, onClose }: { text: string; wpm: number; onClose: () => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [mirror, setMirror] = useState(false)
  const [progress, setProgress] = useState(0)
  const words = countWords(text)
  const total = speakingSeconds(words, wpm)

  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = performance.now()
    // Browsers round scrollTop to whole pixels, so slow speeds (under 1px a frame) need their own running position
    let position = scroller.current?.scrollTop ?? 0
    const tick = (time: number) => {
      const el = scroller.current
      if (el) {
        const distance = el.scrollHeight - el.clientHeight
        // Scroll the whole script in its spoken runtime at 1x
        const perMs = total > 0 ? distance / (total * 1000) : 0
        // Follow the reader when they scroll by hand
        if (Math.abs(el.scrollTop - position) > 2) position = el.scrollTop
        position += perMs * (time - last) * speed
        el.scrollTop = position
        setProgress(distance > 0 ? el.scrollTop / distance : 1)
        if (el.scrollTop >= distance - 1) setPlaying(false)
      }
      last = time
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, speed, total])

  // Take focus off the button that opened it, so Space does not press that button too
  useEffect(() => dialog.current?.focus(), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p) }
      else if (e.key === 'ArrowUp') setSpeed((s) => Math.min(2, Math.round((s + 0.1) * 10) / 10))
      else if (e.key === 'ArrowDown') setSpeed((s) => Math.max(0.5, Math.round((s - 0.1) * 10) / 10))
      else if (e.key.toLowerCase() === 'm') setMirror((m) => !m)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Portal to <body>: the page wrapper's entrance transform would otherwise trap a fixed overlay
  return createPortal(
    <div ref={dialog} tabIndex={-1} className="fixed inset-0 z-[60] flex flex-col bg-black text-white outline-none" role="dialog" aria-modal="true" aria-label="Teleprompter">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
        <button onClick={() => setPlaying((p) => !p)} className="btn btn-primary btn-sm">{playing ? <Pause className="h-3.5 w-3.5" strokeWidth={1.5} /> : <Play className="h-3.5 w-3.5" strokeWidth={1.5} />}{playing ? 'Pause' : 'Start'}</button>
        <button onClick={() => setSpeed((s) => Math.max(0.5, Math.round((s - 0.1) * 10) / 10))} className="btn btn-ghost btn-sm" aria-label="Slower"><Minus className="h-3.5 w-3.5" strokeWidth={1.5} /></button>
        <span className="meta w-10 text-center text-white/70">{speed.toFixed(1)}x</span>
        <button onClick={() => setSpeed((s) => Math.min(2, Math.round((s + 0.1) * 10) / 10))} className="btn btn-ghost btn-sm" aria-label="Faster"><Plus className="h-3.5 w-3.5" strokeWidth={1.5} /></button>
        <button onClick={() => setMirror((m) => !m)} aria-pressed={mirror} className={cn('btn btn-ghost btn-sm', mirror && 'bg-white/10 text-white')}><FlipHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />Mirror</button>
        <span className="meta ml-auto hidden text-white/60 sm:inline">{formatClock(total * (1 - progress) / speed)} left · Space start/pause · ↑↓ speed · M mirror · Esc close</span>
        <button onClick={onClose} className="btn btn-ghost btn-sm" aria-label="Close teleprompter"><X className="h-4 w-4" strokeWidth={1.5} /></button>
      </div>
      <div className="h-0.5 bg-white/10"><div className="h-full bg-accent" style={{ width: `${progress * 100}%` }} /></div>
      <div ref={scroller} className="relative flex-1 overflow-y-auto">
        <div className="pointer-events-none sticky top-[38%] z-10 h-0 border-t border-accent/60" />
        <div className={cn('mx-auto max-w-3xl whitespace-pre-wrap px-6 pb-[60vh] pt-[38vh] text-[32px] font-medium leading-[1.5] sm:text-[44px]', mirror && '-scale-x-100')}>{text}</div>
      </div>
    </div>,
    document.body
  )
}

export default function ScriptStudioPage() {
  const ideasQuery = useIdeas(!isDemo)
  const updateIdea = useUpdateIdea()
  const { comments } = useInboxComments()
  const ideas: ScriptIdea[] = useMemo(() => {
    const list = isDemo
      ? demoIdeas()
      : (ideasQuery.data ?? []).map((i) => ({ id: i._id, title: i.title, outline: i.outline ?? [], keywords: i.keywords ?? [], hook: i.hook, cta: i.cta }))
    return [...list, BLANK]
  }, [ideasQuery.data])

  const [ideaId, setIdeaId] = useState<string | null>(null)
  const idea = ideas.find((i) => i.id === ideaId) ?? ideas[0]
  const [scripts, setScripts] = useStoredState<Record<string, ScriptSection[]>>('cf-scripts', {})
  const [paceId, setPaceId] = useStoredState<string>('cf-script-pace', 'normal')
  const [prompter, setPrompter] = useState(false)
  const [saved, setSaved] = useState(false)
  const wpm = PACES.find((p) => p.id === paceId)?.wpm ?? 150

  const sections = scripts[idea.id] ?? draftSections(idea)
  const setSections = (next: ScriptSection[]) => setScripts((prev) => ({ ...prev, [idea.id]: next }))
  const updateSection = (id: string, fields: Partial<ScriptSection>) => setSections(sections.map((s) => (s.id === id ? { ...s, ...fields } : s)))

  const fullText = sections.filter((s) => s.text.trim()).map((s) => s.text.trim()).join('\n\n')
  const totalWords = countWords(fullText)
  const hook = sections.find((s) => s.id === 'hook')
  const topic = topicOf(idea.title)

  // Comments that mention this idea's keywords: the reason the video exists
  const related = useMemo(() => {
    const terms = (idea.keywords.length ? idea.keywords : topic.split(/\s+/)).map((k) => k.toLowerCase()).filter((k) => k.length > 2)
    return comments.filter((c) => terms.some((t) => c.text.toLowerCase().includes(t))).sort((a, b) => b.likeCount - a.likeCount).slice(0, 5)
  }, [comments, idea.keywords, topic])

  const saveToIdea = useCallback(() => {
    if (isDemo || idea.id === 'blank') return
    const body = sections.filter((s) => s.id !== 'hook' && s.id !== 'cta').map((s) => `## ${s.label}\n${s.text}`).join('\n\n')
    updateIdea.mutate(
      { id: idea.id, hook: hook?.text, cta: sections.find((s) => s.id === 'cta')?.text, notes: body },
      { onSuccess: () => { setSaved(true); setTimeout(() => setSaved(false), 2000) } }
    )
  }, [idea.id, sections, hook, updateIdea])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Script studio"
        description="Write the script section by section, see how long it runs, then read it from the teleprompter."
        actions={
          <>
            {fullText && <CopyButton text={fullText} label="Copy script" className="btn-secondary" />}
            {!isDemo && idea.id !== 'blank' && (
              <button onClick={saveToIdea} disabled={updateIdea.isPending} className="btn btn-secondary">{saved ? <Check className="h-4 w-4 text-positive" strokeWidth={1.5} /> : <Save className="h-4 w-4" strokeWidth={1.5} />}{saved ? 'Saved' : 'Save to idea'}</button>
            )}
            <button onClick={() => setPrompter(true)} disabled={!fullText} className="btn btn-primary"><ScrollText className="h-4 w-4" strokeWidth={1.5} />Teleprompter</button>
          </>
        }
      />

      {updateIdea.error && <p role="alert" className="text-[13px] text-negative">Could not save the script: {updateIdea.error.message}</p>}

      <div className="surface flex flex-col gap-4 p-4 md:flex-row md:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="idea-select" className="label">Video</label>
          <select id="idea-select" value={idea.id} onChange={(e) => setIdeaId(e.target.value)} className="field">
            {ideas.map((i) => <option key={i.id} value={i.id}>{i.id === 'blank' ? 'Blank script' : i.title}</option>)}
          </select>
        </div>
        <div>
          <span className="label">Speaking pace</span>
          <div className="flex gap-1 rounded-lg border border-line bg-canvas p-0.5">
            {PACES.map((p) => (
              <button key={p.id} onClick={() => setPaceId(p.id)} aria-pressed={paceId === p.id} className={cn('h-8 rounded-md px-3 text-[13px] transition-colors', paceId === p.id ? 'bg-raised text-fg' : 'text-fg-3 hover:text-fg')}>{p.label}</button>
            ))}
          </div>
        </div>
        <div className="flex gap-6 md:pl-2">
          <div><p className="text-[13px] text-fg-3">Words</p><p className="mt-1 text-xl font-medium text-fg tabular-nums">{totalWords.toLocaleString('en-US')}</p></div>
          <div><p className="text-[13px] text-fg-3">Runtime</p><p className="mt-1 text-xl font-medium text-fg tabular-nums">{formatClock(speakingSeconds(totalWords, wpm))}</p></div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          {sections.map((section, index) => {
            const words = countWords(section.text)
            return (
              <section key={section.id} className="surface p-4">
                <div className="flex items-center gap-3">
                  <span className="meta w-6">{String(index + 1).padStart(2, '0')}</span>
                  <input value={section.label} onChange={(e) => updateSection(section.id, { label: e.target.value })} aria-label="Section name" className="min-w-0 flex-1 bg-transparent text-sm font-medium text-fg outline-none" />
                  <span className="meta">{words}w · {formatClock(speakingSeconds(words, wpm))}</span>
                  {section.id !== 'hook' && section.id !== 'cta' && (
                    <button onClick={() => setSections(sections.filter((s) => s.id !== section.id))} className="rounded-md p-1 text-fg-3 transition-colors hover:bg-raised hover:text-fg" aria-label={`Remove ${section.label}`}><Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} /></button>
                  )}
                </div>
                {section.id === 'hook' && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {HOOK_FORMULAS.map((f) => (
                      <button key={f.id} title={f.when} onClick={() => updateSection('hook', { text: f.build(topic, idea.question) })} className="h-7 rounded-md border border-line px-2.5 text-[12px] text-fg-2 transition-colors hover:border-line-strong hover:text-fg">{f.name}</button>
                    ))}
                  </div>
                )}
                <textarea
                  value={section.text}
                  onChange={(e) => updateSection(section.id, { text: e.target.value })}
                  rows={section.id === 'hook' || section.id === 'cta' ? 3 : 5}
                  placeholder={section.id === 'hook' ? 'The first 15 seconds: the payoff, not a greeting' : 'What you say in this part'}
                  aria-label={`${section.label} text`}
                  className="field mt-3 resize-y text-[15px] leading-6"
                />
                {section.id === 'hook' && (
                  <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
                    {checkHook(section.text, wpm).map((c) => (
                      <li key={c.label} className="flex items-center gap-2 text-[13px] text-fg-2"><span className={cn('h-1.5 w-1.5 rounded-full', c.ok ? 'bg-positive' : 'bg-caution')} />{c.label}</li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { const at = sections.length - 1; setSections([...sections.slice(0, at), { id: `point-${Date.now()}`, label: 'New section', text: '' }, sections[at]]) }} className="btn btn-secondary btn-sm"><Plus className="h-3.5 w-3.5" strokeWidth={1.5} />Add section</button>
            <button onClick={() => setSections(draftSections(idea))} className="btn btn-ghost btn-sm">Start over from the outline</button>
          </div>
        </div>

        <aside className="space-y-4">
          <section className="surface p-4">
            <SectionHeader title="Why viewers want this" caption="Comments that mention this topic" />
            {related.length === 0 ? (
              <p className="mt-3 text-[13px] text-fg-3">No matching comments yet. Keep them in mind while you write.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {related.map((c) => (
                  <li key={c.id} className="border-l-2 border-line-strong pl-3">
                    <p className="text-[13px] leading-5 text-fg-2">{c.text}</p>
                    <p className="meta mt-1">{c.authorName} · {c.likeCount} likes</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="surface p-4 text-[13px] leading-5 text-fg-2">
            <p className="font-medium text-fg">Retention notes</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-4">
              <li>Viewers decide in the first 15 to 30 seconds. Lead with what they get.</li>
              <li>Change something every 30 to 60 seconds: a demo, a visual, a new question.</li>
              <li>Answer the comment that inspired the video by name. It builds loyalty.</li>
            </ul>
          </section>
          {isDemo && <p className="px-1 text-[12px] text-fg-3">Scripts are saved in this browser.</p>}
        </aside>
      </div>

      {prompter && <Teleprompter text={fullText} wpm={wpm} onClose={() => setPrompter(false)} />}
    </div>
  )
}
