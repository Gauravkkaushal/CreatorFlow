'use client'

import { useState } from 'react'
import {
  Radio,
  Plus,
  PenLine,
  X,
  Clock,
  CheckCircle2,
  Circle,
  Mic,
  Monitor,
  Image as ImageIcon,
  ListChecks,
  Calendar,
  Wand2,
} from 'lucide-react'
import { DEMO_BROADCASTS, DEMO_TOPICS, isClientDemoMode } from '@/lib/demo-mode'
import { EmptyState } from '@/components/dashboard/empty-state'
import { useIdeas, useCreateIdea } from '@/lib/use-ideas'

const isDemo = isClientDemoMode()
const audienceTopics = isDemo ? DEMO_TOPICS : []
import { formatDate } from '@/lib/utils'
import { PageHeader } from '@/components/ui/page-header'

// ─── Pre-stream checklist ───────────────────────────────────────────────────
const DEFAULT_CHECKLIST = [
  { id: 'c1', label: 'Test audio levels and microphone', category: 'audio', done: false },
  { id: 'c2', label: 'Check camera focus and lighting', category: 'video', done: false },
  { id: 'c3', label: 'Set up stream overlays and alerts', category: 'overlay', done: false },
  { id: 'c4', label: 'Prepare thumbnail and title card', category: 'thumbnail', done: false },
  { id: 'c5', label: 'Test internet connection stability', category: 'technical', done: false },
  { id: 'c6', label: 'Prepare coding environment / screen share', category: 'technical', done: false },
  { id: 'c7', label: 'Draft chat engagement prompts', category: 'engagement', done: false },
  { id: 'c8', label: 'Schedule and promote on social media', category: 'promotion', done: true },
]

const CHECKLIST_ICONS: Record<string, typeof Mic> = {
  audio: Mic, video: Monitor, overlay: Monitor, thumbnail: ImageIcon,
  technical: Monitor, engagement: Radio, promotion: Radio,
}

// ─── Mock stream templates ──────────────────────────────────────────────────
const STREAM_TEMPLATES = [
  { id: 'tmpl-1', name: 'Live Coding Session', title: 'Live: Building {Topic} from Scratch', description: 'Join me for a live coding session!', category: 'Technology' },
  { id: 'tmpl-2', name: 'Q&A Deep Dive', title: 'Q&A: Answering Your {Topic} Questions', description: 'Let\'s tackle your questions live!', category: 'Education' },
]

export default function StreamStudioPage() {
  const [checklist, setChecklist] = useState(DEFAULT_CHECKLIST)
  const [showNewStream, setShowNewStream] = useState(false)
  const [showAgendaModal, setShowAgendaModal] = useState<typeof DEMO_BROADCASTS[0] | null>(null)
  const [generatingAgenda, setGeneratingAgenda] = useState(false)
  const [generatedAgenda, setGeneratedAgenda] = useState<string | null>(null)
  const [streamTitle, setStreamTitle] = useState('')
  const [streamDescription, setStreamDescription] = useState('')
  const [streamTopic, setStreamTopic] = useState('')
  const [duration, setDuration] = useState(90)
  const [notice, setNotice] = useState<string | null>(null)
  const [streamStart, setStreamStart] = useState('')
  const ideas = useIdeas(!isDemo)
  const createIdea = useCreateIdea()
  // Live streams are saved as livestream ideas, so they also show on the calendar and planner
  const broadcasts = isDemo
    ? DEMO_BROADCASTS
    : (ideas.data ?? []).filter((idea) => idea.contentType === 'livestream').map((idea) => ({
        _id: idea._id,
        title: idea.title,
        description: idea.description ?? '',
        scheduledStartTime: new Date(idea.scheduledDate ?? idea.createdAt),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        status: 'local' as const,
        isDemo: false,
        agenda: idea.outline,
      }))

  const showNotice = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(null), 3500)
  }

  const applyTemplate = (template: typeof STREAM_TEMPLATES[number]) => {
    const topic = streamTopic || audienceTopics[0]?.name || 'your topic'
    setStreamTopic(topic)
    setStreamTitle(template.title.replace('{Topic}', topic))
    setStreamDescription(template.description)
    setShowNewStream(true)
  }

  const doneCount = checklist.filter((c) => c.done).length
  const completionPct = Math.round((doneCount / checklist.length) * 100)

  const toggleCheck = (id: string) => {
    setChecklist((prev) => prev.map((c) => c.id === id ? { ...c, done: !c.done } : c))
  }

  const handleGenerateAgenda = (broadcast: typeof DEMO_BROADCASTS[0]) => {
    setShowAgendaModal(broadcast)
    setGeneratingAgenda(true)
    setGeneratedAgenda(null)
    setTimeout(() => {
      setGeneratingAgenda(false)
      setGeneratedAgenda(`# ${broadcast.title}\n\n## Stream Agenda (${duration} min)\n\n${broadcast.agenda?.map((a, i) => `${i + 1}. ${a}`).join('\n')}\n\n## Suggested Chat Questions\n- "What's your experience with this topic?"\n- "Drop a 🔥 if you're learning something new!"\n- "What should I cover next?"`)
    }, 1800)
  }

  const handleGenerateTitle = () => {
    if (!streamTopic) return
    const titles = [
      `Live: Building ${streamTopic} from Scratch`,
      `🔴 LIVE: ${streamTopic} — Q&A + Demo`,
      `Coding Live: Complete ${streamTopic} Tutorial`,
    ]
    setStreamTitle(titles[Math.floor(Math.random() * titles.length)])
    setStreamDescription(`Join me live as we deep-dive into ${streamTopic}! We'll cover core concepts, live coding, and I'll answer your questions in real-time. Don't miss it!\n\n🔔 Subscribe to get notified when I go live!`)
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Live studio"
        description="Plan, rehearse and run your streams"
        actions={
          <>
        <div className="flex items-center gap-2">
          {isDemo && (
            <span className="tag">Demo data</span>
          )}
          <button
            onClick={() => setShowNewStream(true)}
            className="btn btn-primary"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} /> Plan a stream
          </button>
        </div>
          </>
        }
      />
      {notice && <div role="status" className="rounded-xl border border-positive/30 bg-positive-soft px-4 py-3 text-sm text-fg">{notice}</div>}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left column: Upcoming streams */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-base font-medium text-fg">Upcoming streams</h2>
          {broadcasts.length === 0 && (
            <EmptyState icon={Radio} title="No live streams planned" description="Plan a stream to build its agenda, checklist and title ideas here." />
          )}
          {broadcasts.map((broadcast) => (
            <div key={broadcast._id} className="surface p-6">
              <div className="flex items-start gap-6">
                <div className="flex-1 min-w-0">
                  <p className="meta flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent-ink" /> Scheduled
                    {broadcast.isDemo && <span>· demo</span>}
                  </p>
                  <h3 className="mt-2 text-lg font-medium text-fg">{broadcast.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-fg-2">{broadcast.description}</p>
                  <p className="meta mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" strokeWidth={1.5} /> {formatDate(broadcast.scheduledStartTime, 'EEE, MMM d · h:mm a')}</span>
                    <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" strokeWidth={1.5} /> {broadcast.timezone}</span>
                  </p>

                  {/* Agenda preview */}
                  {broadcast.agenda && (
                    <ol className="mt-5 space-y-1.5 border-l border-line pl-3">
                      {broadcast.agenda.slice(0, 3).map((item, i) => (
                        <li key={i} className="flex gap-2 text-[13px] leading-5 text-fg-2">
                          <span className="font-mono text-fg-3 tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                          {item}
                        </li>
                      ))}
                      {broadcast.agenda.length > 3 && (
                        <li className="pl-7 text-[13px] text-fg-3">{broadcast.agenda.length - 3} more items</li>
                      )}
                    </ol>
                  )}
                </div>
              </div>
              <div className="mt-6 flex gap-2 border-t border-line pt-4">
                <button onClick={() => handleGenerateAgenda(broadcast)} className="btn btn-secondary btn-sm">
                  <Wand2 className="h-3.5 w-3.5" strokeWidth={1.5} /> Draft agenda
                </button>
                <button onClick={() => showNotice(`Control room opened for “${broadcast.title}”`)} className="btn btn-primary btn-sm ml-auto">
                  <Radio className="h-3.5 w-3.5" strokeWidth={1.5} /> Go live
                </button>
              </div>
            </div>
          ))}

          {/* Empty state / add */}
          <button
            onClick={() => setShowNewStream(true)}
            className="group flex h-14 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-fg-3 transition-colors hover:bg-card hover:text-fg"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span className="text-sm">Plan another stream</span>
          </button>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {/* Pre-stream checklist */}
          <div className="surface overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-line">
              <div className="flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-fg-3" strokeWidth={1.5} />
                <h3 className="text-sm font-medium text-fg">Before you go live</h3>
              </div>
              <span className="meta">
                {doneCount}/{checklist.length}
              </span>
            </div>
            <div className="p-4">
              <div className="mb-3 h-1 overflow-hidden rounded-full bg-raised">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${completionPct === 100 ? 'bg-positive' : 'bg-fg-2'}`}
                  style={{ width: `${completionPct}%` }}
                />
              </div>
              <div className="space-y-0.5">
                {checklist.map((item) => {
                  const Icon = CHECKLIST_ICONS[item.category] || Circle
                  return (
                    <button
                      key={item.id}
                      onClick={() => toggleCheck(item.id)}
                      className={`flex h-9 w-full items-center gap-3 rounded-lg px-2 text-left transition-colors ${
                        item.done ? 'opacity-60' : 'hover:bg-raised'
                      }`}
                    >
                      {item.done ? (
                        <CheckCircle2 className="w-4 h-4 text-positive shrink-0" strokeWidth={1.5} />
                      ) : (
                        <Circle className="w-4 h-4 text-fg-2 shrink-0" strokeWidth={1.5} />
                      )}
                      <span className={`text-[13px] ${item.done ? 'text-fg-3 line-through' : 'text-fg'}`}>
                        {item.label}
                      </span>
                    </button>
                  )
                })}
              </div>
              {completionPct === 100 && (
                <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-positive-soft rounded-lg border border-positive/30">
                  <CheckCircle2 className="w-4 h-4 text-positive" strokeWidth={1.5} />
                  <span className="text-[13px] text-fg">Everything is checked. You are ready to go live</span>
                </div>
              )}
            </div>
          </div>

          {/* Stream templates */}
          <div className="surface overflow-hidden">
            <div className="p-4 border-b border-line">
              <h3 className="text-sm font-medium text-fg">Stream templates</h3>
            </div>
            <div className="divide-y divide-line">
              {STREAM_TEMPLATES.map((tmpl) => (
                <div key={tmpl.id} className="flex items-center gap-3 p-3.5 hover:bg-raised transition-colors">
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] text-fg">{tmpl.name}</p>
                    <p className="text-xs text-fg-3 truncate">{tmpl.category}</p>
                  </div>
                  <button onClick={() => applyTemplate(tmpl)} className="btn btn-ghost btn-sm">Use</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* New Stream Modal */}
      {showNewStream && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setShowNewStream(false)}>
          <div className="bg-card border border-line rounded-xl w-full max-w-lg max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-line">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-raised rounded-lg flex items-center justify-center">
                  <PenLine className="w-4 h-4 text-fg" strokeWidth={1.5} />
                </div>
                <h2 className="text-base font-medium text-fg">Plan a stream</h2>
              </div>
              <button onClick={() => setShowNewStream(false)} className="text-fg-3 hover:text-fg-2">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <label className="label">Stream topic</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. JWT Authentication, React Hooks"
                    value={streamTopic}
                    onChange={(e) => setStreamTopic(e.target.value)}
                    className="flex-1 px-3 py-2.5 text-sm border border-line rounded-lg focus:outline-none focus:ring-0 focus:border-line-strong"
                  />
                  <button
                    onClick={handleGenerateTitle}
                    disabled={!streamTopic}
                    className="px-3 py-2.5 bg-raised hover:bg-raised text-accent-ink rounded-lg text-xs font-medium disabled:opacity-50 transition-colors flex items-center gap-1"
                  >
                    <Wand2 className="w-3.5 h-3.5" strokeWidth={1.5} /> AI
                  </button>
                </div>
                {/* From audience topics */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {audienceTopics.map((t) => (
                    <button
                      key={t._id}
                      onClick={() => setStreamTopic(t.name)}
                      className="px-2.5 py-1 text-xs bg-raised text-accent-ink rounded-full border border-line-strong hover:bg-raised transition-colors"
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Title</label>
                <input
                  type="text"
                  placeholder="Stream title"
                  value={streamTitle}
                  onChange={(e) => setStreamTitle(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-line rounded-lg focus:outline-none focus:ring-0 focus:border-line-strong"
                />
              </div>
              {streamDescription && (
                <div>
                  <label className="label">Description (AI-generated)</label>
                  <textarea
                    rows={4}
                    value={streamDescription}
                    onChange={(e) => setStreamDescription(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-line rounded-lg focus:outline-none focus:ring-0 resize-none"
                  />
                </div>
              )}
              <div>
                <label htmlFor="stream-start" className="block text-xs font-medium text-fg mb-1.5">Date &amp; time{!isDemo && ' (required)'}</label>
                <input
                  id="stream-start"
                  type="datetime-local"
                  value={streamStart}
                  onChange={(e) => setStreamStart(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-line rounded-lg focus:outline-none focus:ring-0 focus:border-line-strong"
                />
              </div>
              <div>
                <label className="label">Duration: {duration} min</label>
                <input
                  type="range"
                  min={30}
                  max={180}
                  step={15}
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full accent-[#e5002e]"
                />
                <div className="flex justify-between text-xs text-fg-3 mt-0.5">
                  <span>30 min</span><span>180 min</span>
                </div>
              </div>
            </div>
            {createIdea.error && <p role="alert" className="mx-5 rounded-lg border border-negative/30 bg-negative-soft px-3 py-2 text-xs text-negative">{createIdea.error.message}</p>}
            <div className="flex gap-3 p-5 border-t border-line">
              <button onClick={() => setShowNewStream(false)} className="flex-1 px-4 py-2.5 border border-line text-sm text-fg-2 rounded-lg hover:bg-raised transition-colors">
                Cancel
              </button>
              <button
                disabled={createIdea.isPending || (!isDemo && !streamStart)}
                onClick={async () => {
                  if (!streamTitle.trim()) return showNotice('Add a stream title before scheduling.')
                  if (!isDemo) {
                    try {
                      await createIdea.mutateAsync({
                        title: streamTitle.trim().slice(0, 200),
                        contentType: 'livestream',
                        status: 'scheduled',
                        description: streamDescription.slice(0, 1000),
                        scheduledDate: new Date(streamStart).toISOString(),
                        notes: `Duration: ${duration} min`,
                        sourceTopicName: streamTopic || undefined,
                      })
                    } catch {
                      return // createIdea.error is shown above the buttons
                    }
                    setStreamStart('')
                  }
                  setShowNewStream(false)
                  showNotice(`“${streamTitle}” has been scheduled for your publishing calendar.`)
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Calendar className="w-4 h-4" strokeWidth={1.5} /> {createIdea.isPending ? 'Scheduling' : 'Schedule Stream'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Agenda Modal */}
      {showAgendaModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setShowAgendaModal(null)}>
          <div className="bg-card border border-line rounded-xl w-full max-w-lg max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-line">
              <h2 className="text-base font-medium text-fg">AI stream agenda</h2>
              <button onClick={() => setShowAgendaModal(null)} className="text-fg-3 hover:text-fg-2">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {generatingAgenda ? (
                <div className="flex flex-col items-center justify-center h-40 gap-3">
                  <div className="w-10 h-10 border-4 border-line-strong border-t-fg-2 rounded-full animate-spin" />
                  <p className="text-sm text-fg-3">Building your agenda…</p>
                </div>
              ) : generatedAgenda ? (
                <pre className="text-xs text-fg leading-relaxed whitespace-pre-wrap font-mono bg-raised p-4 rounded-lg border border-line">
                  {generatedAgenda}
                </pre>
              ) : null}
            </div>
            {generatedAgenda && (
              <div className="p-5 border-t border-line">
                <button
                  onClick={() => { navigator.clipboard.writeText(generatedAgenda!); setShowAgendaModal(null) }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-lg transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} /> Copy Agenda
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
