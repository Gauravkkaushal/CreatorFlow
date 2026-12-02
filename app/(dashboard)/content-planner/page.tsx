'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowRight,
  Clock3,
  GripVertical,
  MessageCircle,
  Plus,
  PenLine,
  WandSparkles,
  X,
} from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { DEMO_CONTENT_IDEAS, DEMO_TOPICS, isClientDemoMode } from '@/lib/demo-mode'
import { useInsights } from '@/lib/use-insights'
import { useIdeas, useCreateIdea, useUpdateIdea, type Idea } from '@/lib/use-ideas'
import { formatDate } from '@/lib/utils'
import type { ContentIdea, ContentStatus, ContentType } from '@/types'

const isDemo = isClientDemoMode()

type WritingLanguage = 'english' | 'hinglish'
type ScriptResult = { outline: string[]; description: string; hook: string; cta: string }

const CREATOR_TEMPLATES = [
  { id: 'tutorial', title: 'Step-by-step tutorial', hint: 'Teach a process clearly from start to finish.' },
  { id: 'problem', title: 'Problem → solution', hint: 'Start with a pain point and show the fix.' },
  { id: 'story', title: 'Story / experience', hint: 'Share an insight through a personal narrative.' },
  { id: 'list', title: 'Tips & listicle', hint: 'Fast, useful ideas for quick viewer value.' },
] as const

type Project = Pick<ContentIdea, '_id' | 'title' | 'contentType' | 'status' | 'titleSuggestions' | 'outline' | 'keywords' | 'description' | 'sourceTopicId'> & {
  demand?: number
  due?: string
  color: string
  script?: ScriptResult
}

const stageOrder: ContentStatus[] = ['idea', 'draft', 'approved', 'scheduled', 'published']
const stages: Record<ContentStatus, { title: string; description: string; accent: string }> = {
  idea: { title: 'Ideas', description: 'Worth exploring', accent: 'bg-fg-3/50' },
  draft: { title: 'Writing', description: 'Outline and script', accent: 'bg-fg-3' },
  approved: { title: 'Producing', description: 'Film and edit', accent: 'bg-fg-2' },
  scheduled: { title: 'Scheduled', description: 'Ready to publish', accent: 'bg-accent' },
  published: { title: 'Published', description: 'Track what worked', accent: 'bg-positive' },
}

const initialProjects: Project[] = [
  ...DEMO_CONTENT_IDEAS.map((idea, index) => ({
    ...idea,
    status: index === 0 ? 'draft' as const : 'approved' as const,
    demand: index === 0 ? 92 : 87,
    due: index === 0 ? 'Outline due today' : 'Film on Wednesday',
    color: index === 0 ? 'from-red-500 via-fuchsia-600 to-violet-900' : 'from-sky-500 via-indigo-700 to-violet-950',
  })),
  {
    _id: 'idea-3', title: 'File Uploads in Node.js: Multer + AWS S3', contentType: 'video', status: 'idea',
    titleSuggestions: ['Node.js File Upload Guide'], outline: ['Configure Multer', 'Connect S3', 'Secure uploads'],
    keywords: ['Node.js', 'AWS S3', 'Multer'], sourceTopicId: 'topic-3', description: 'A requested practical tutorial on secure uploads.', demand: 78, due: '14 viewer requests', color: 'from-orange-500 via-rose-600 to-fuchsia-950',
  },
  {
    _id: 'idea-4', title: 'Live Q&A: Fixing Auth Bugs Together', contentType: 'livestream', status: 'scheduled',
    titleSuggestions: [], outline: ['Welcome', 'Live fixes', 'Viewer Q&A'], keywords: ['JWT', 'Live coding'], description: 'A community live session built from repeated authentication questions.', demand: 74, due: 'Friday, 6:00 PM', color: 'from-rose-500 via-red-600 to-orange-950',
  },
  {
    _id: 'idea-5', title: 'REST vs GraphQL: When Each One Wins', contentType: 'video', status: 'published',
    titleSuggestions: [], outline: [], keywords: ['GraphQL', 'REST API'], description: 'Published last week. Strong conversation starter.', demand: 69, due: 'Published 6 days ago', color: 'from-emerald-500 via-teal-600 to-slate-950',
  },
]

const TYPE_COLORS: Record<ContentType, string> = {
  video: 'from-violet-500 via-fuchsia-600 to-indigo-950',
  short: 'from-sky-500 via-indigo-700 to-violet-950',
  livestream: 'from-rose-500 via-red-600 to-orange-950',
}

function toProject(idea: Idea): Project {
  return {
    _id: idea._id,
    title: idea.title,
    contentType: idea.contentType,
    status: idea.status,
    titleSuggestions: [],
    outline: idea.outline,
    keywords: idea.keywords,
    description: idea.description,
    due: idea.scheduledDate ? `Scheduled ${formatDate(idea.scheduledDate)}` : undefined,
    color: TYPE_COLORS[idea.contentType],
    script: idea.hook || idea.cta || idea.draftDescription
      ? { hook: idea.hook ?? '', cta: idea.cta ?? '', description: idea.draftDescription ?? '', outline: idea.outline }
      : undefined,
  }
}

export default function ContentPlannerPage() {
  const [demoProjects, setDemoProjects] = useState<Project[]>(initialProjects)
  const ideas = useIdeas(!isDemo)
  const createIdea = useCreateIdea()
  const updateIdea = useUpdateIdea()
  const projects = isDemo ? demoProjects : (ideas.data ?? []).map(toProject)
  const [showGenerator, setShowGenerator] = useState(false)
  const insights = useInsights(!isClientDemoMode())
  const audienceTopics = isClientDemoMode() ? DEMO_TOPICS : insights.data?.topics ?? []
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [topic, setTopic] = useState('')
  const [generating, setGenerating] = useState(false)
  const [writingLanguage, setWritingLanguage] = useState<WritingLanguage>('english')
  const [templateId, setTemplateId] = useState<typeof CREATOR_TEMPLATES[number]['id']>('tutorial')
  const [scriptResult, setScriptResult] = useState<ScriptResult | null>(null)
  const [scriptError, setScriptError] = useState<string | null>(null)
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null)
  const activeRequestRef = useRef('')
  const selectedTemplate = CREATOR_TEMPLATES.find((item) => item.id === templateId) ?? CREATOR_TEMPLATES[0]

  useEffect(() => {
    const suggestedTopic = new URLSearchParams(window.location.search).get('topic')
    if (!suggestedTopic) return

    setTopic(suggestedTopic)
    setShowGenerator(true)
  }, [])

  const invalidateGeneration = () => {
    activeRequestRef.current = ''
    setGenerating(false)
    setScriptResult(null)
    setScriptError(null)
  }
  const moveProjectToStage = (id: string, status: ContentStatus) => {
    if (isDemo) setDemoProjects((current) => current.map((project) => project._id === id ? { ...project, status } : project))
    else updateIdea.mutate({ id, status })
    setSelectedProject((current) => current?._id === id ? { ...current, status } : current)
  }

  const moveProject = (id: string, direction: -1 | 1) => {
    const project = projects.find((item) => item._id === id)
    if (!project) return
    const nextIndex = Math.min(Math.max(stageOrder.indexOf(project.status) + direction, 0), stageOrder.length - 1)
    moveProjectToStage(id, stageOrder[nextIndex])
  }

  const closeGenerator = () => {
    setTopic('')
    setScriptResult(null)
    setShowGenerator(false)
  }

  const createProject = async () => {
    if (!topic.trim()) return
    if (!isDemo) {
      setGenerating(true)
      setScriptError(null)
      try {
        await createIdea.mutateAsync({
          title: topic.trim().slice(0, 200),
          contentType: 'video',
          status: 'idea',
          outline: scriptResult?.outline ?? [],
          keywords: topic.trim().split(/\s+/).slice(0, 3),
          description: 'A new idea ready for you to shape into a video.',
          draftDescription: scriptResult?.description,
          hook: scriptResult?.hook,
          cta: scriptResult?.cta,
          sourceTopicName: audienceTopics.some((t) => t.name === topic.trim()) ? topic.trim() : undefined,
        })
        closeGenerator()
      } catch (error) {
        setScriptError(error instanceof Error ? error.message : 'Could not save your idea')
      } finally {
        setGenerating(false)
      }
      return
    }
    setGenerating(true)
    window.setTimeout(() => {
      setDemoProjects((current) => [{
        _id: 'idea-' + Date.now(), title: topic.trim() + ': Complete Creator Guide', contentType: 'video', status: 'idea',
        titleSuggestions: [], outline: scriptResult?.outline ?? ['The audience problem', 'Core concept', 'Practical walkthrough', 'Common mistakes'],
        keywords: topic.trim().split(' ').slice(0, 3), description: scriptResult?.description ?? 'A new AI-assisted idea ready for you to shape into a video.', script: scriptResult ?? undefined,
        demand: 80, due: 'New audience signal', color: 'from-violet-500 via-fuchsia-600 to-indigo-950',
      }, ...current])
      setTopic('')
      setScriptResult(null)
      activeRequestRef.current = ''
      setGenerating(false)
      setShowGenerator(false)
    }, 700)
  }

  const generateWriting = async () => {
    if (!topic.trim()) return
    setGenerating(true)
    setScriptError(null)
    const currentTopic = topic.trim()
    const currentTemplateId = templateId
    const currentLanguage = writingLanguage
    // Assign a unique ID per invocation so older requests never match again even if inputs repeat
    const requestId = `gen-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    activeRequestRef.current = requestId

    try {
      const title = `${currentTopic} — ${selectedTemplate.title}`
      const response = await fetch('/api/ai/generate-script', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, keywords: currentTopic.split(/\s+/).slice(0, 5), language: currentLanguage }),
      })
      const payload = await response.json()
      if (!response.ok || !payload.success) throw new Error(payload.error || 'Could not generate your content')
      // Discard responses for superseded generator inputs
      if (activeRequestRef.current === requestId) {
        setScriptResult(payload.data)
      }
    } catch (error) {
      if (activeRequestRef.current === requestId) {
        setScriptError(error instanceof Error ? error.message : 'Could not generate your content')
      }
    } finally {
      if (activeRequestRef.current === requestId) {
        setGenerating(false)
      }
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Ideas and projects"
        description={`${projects.length} videos and streams, from first idea to published`}
        actions={
          <button onClick={() => setShowGenerator(true)} className="btn btn-primary">
            <Plus className="h-4 w-4" strokeWidth={1.5} /> New from an idea
          </button>
        }
      />

      {(ideas.error || updateIdea.error) && (
        <div role="alert" className="rounded-xl border border-negative/30 bg-negative-soft px-5 py-4 text-sm text-negative">
          {(ideas.error ?? updateIdea.error)?.message}
        </div>
      )}
      {ideas.isLoading && <p role="status" className="text-sm text-fg-3">Loading your ideas</p>}

      <section className="overflow-x-auto pb-3">
        <div className="grid min-w-[1360px] grid-cols-5 gap-4">
          {stageOrder.map((status) => {
            const stage = stages[status]
            const stageProjects = projects.filter((project) => project.status === status)
            return (
              <div
                key={status}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => {
                  if (draggedProjectId) moveProjectToStage(draggedProjectId, status)
                  setDraggedProjectId(null)
                }}
                className={'kanban-column flex min-h-[560px] flex-col p-2 transition-colors ' + (draggedProjectId ? 'kanban-column-active' : '')}
              >
                <div className="mb-3 flex items-start justify-between px-2 pt-2">
                  <div><div className="flex items-center gap-2"><span className={'h-2 w-2 rounded-full ' + stage.accent} /><h2 className="text-sm font-medium text-fg">{stage.title}</h2><span className="meta">{stageProjects.length}</span></div><p className="mt-0.5 text-xs text-fg-3">{stage.description}</p></div>
                  <button onClick={() => setShowGenerator(true)} className="flex h-7 w-7 items-center justify-center rounded-md text-fg-3 transition-colors hover:bg-raised hover:text-fg" aria-label={'Add ' + stage.title + ' project'}><Plus className="h-4 w-4" strokeWidth={1.5} /></button>
                </div>
                <div className="space-y-2">
                  {stageProjects.map((project) => (
                    <article
                      key={project._id}
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = 'move'
                        event.dataTransfer.setData('text/plain', project._id)
                        setDraggedProjectId(project._id)
                      }}
                      onDragEnd={() => setDraggedProjectId(null)}
                      className={'kanban-card group overflow-hidden rounded-lg border ' + (draggedProjectId === project._id ? 'kanban-card-dragging' : '')}
                    >
                      <div className="p-3.5">
                        <div className="mb-2 flex items-center justify-between"><span className="meta">{project.contentType === 'livestream' ? 'Live stream' : project.contentType === 'short' ? 'Short' : 'Video'}</span><GripVertical className="h-4 w-4 text-fg-3 opacity-0 transition-opacity group-hover:opacity-100" strokeWidth={1.5} /></div>
                        <button onClick={() => setSelectedProject(project)} className="text-left text-sm leading-5 text-fg hover:underline hover:decoration-line-strong hover:underline-offset-2">{project.title}</button>
                        <p className="mt-1.5 line-clamp-2 text-[13px] leading-5 text-fg-3">{project.description}</p>
                        <div className="mt-3 flex items-center justify-between gap-2">{project.demand !== undefined && <span className="meta inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" strokeWidth={1.5} /> {project.demand}</span>}{project.due && <span className="inline-flex min-w-0 items-center gap-1 text-xs text-fg-3"><Clock3 className="h-3 w-3 shrink-0" strokeWidth={1.5} /><span className="truncate">{project.due}</span></span>}</div>
                        <div className="mt-3 flex gap-1 border-t border-line pt-2"><button disabled={status === 'idea'} onClick={() => moveProject(project._id, -1)} className="btn btn-ghost h-7 px-2 text-xs disabled:opacity-30" aria-label="Move to previous stage">Back</button><button onClick={() => setSelectedProject(project)} className="btn btn-ghost h-7 flex-1 px-2 text-xs">Open</button><button disabled={status === 'published'} onClick={() => moveProject(project._id, 1)} className="btn btn-ghost h-7 px-2 text-xs disabled:opacity-30" aria-label="Move to next stage">Next</button></div>
                      </div>
                    </article>
                  ))}
                </div>
                {status === 'idea' && <button onClick={() => setShowGenerator(true)} className="mt-2 flex h-12 items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong text-[13px] text-fg-3 transition-colors hover:bg-card hover:text-fg"><Plus className="h-4 w-4" strokeWidth={1.5} /> Add an idea</button>}
              </div>
            )
          })}
        </div>
      </section>

      {showGenerator && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
          onClick={(event) => event.target === event.currentTarget && setShowGenerator(false)}
        >
          <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-line bg-card">
            <div className="shrink-0 flex items-center justify-between border-b border-line p-5">
              <div><h2 className="text-base font-medium text-fg">New video idea</h2><p className="mt-0.5 text-[13px] text-fg-3">Start from a viewer request or any topic you want to cover</p></div>
              <button onClick={() => setShowGenerator(false)} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-3 transition-colors hover:bg-raised hover:text-fg" aria-label="Close"><X className="h-5 w-5" strokeWidth={1.5} /></button>
            </div>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
              <div>
                <label htmlFor="idea-topic" className="label">What should this video be about?</label>
                <input
                  id="idea-topic"
                  autoFocus
                  value={topic}
                  onChange={(event) => {
                    setTopic(event.target.value)
                    invalidateGeneration()
                  }}
                  placeholder="JWT authentication for beginners"
                  className="field h-10"
                />
              </div>
              {audienceTopics.length > 0 && (
                <div>
                  <p className="label">From your audience</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {audienceTopics.map((audienceTopic) => (
                      <button
                        key={audienceTopic._id}
                        onClick={() => {
                          setTopic(audienceTopic.name)
                          invalidateGeneration()
                        }}
                        className={'h-7 rounded-md border px-2.5 text-xs transition-colors ' + (topic === audienceTopic.name ? 'border-accent-ink/50 bg-accent-soft text-fg' : 'border-line bg-raised text-fg-2 hover:text-fg')}
                      >
                        {audienceTopic.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {!scriptResult && (
                <div>
                  <p className="label">Format</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {CREATOR_TEMPLATES.map((template) => (
                      <button
                        key={template.id}
                        onClick={() => {
                          setTemplateId(template.id)
                          invalidateGeneration()
                        }}
                        className={'rounded-lg border p-3 text-left transition-colors ' + (templateId === template.id ? 'border-accent-ink/50 bg-accent-soft' : 'border-line bg-raised hover:border-line-strong')}
                      >
                        <p className="text-[13px] text-fg">{template.title}</p>
                        <p className="mt-1 text-xs leading-4 text-fg-3">{template.hint}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {scriptResult && (
                <div className="max-h-80 overflow-y-auto rounded-lg border border-line bg-canvas p-4 pr-3">
                  <p className="meta sticky top-0 bg-canvas pb-2">{selectedTemplate.title} · {writingLanguage === 'hinglish' ? 'Hinglish' : 'English'} draft</p>
                  <div className="mt-1 grid gap-3 text-xs leading-5 text-fg-2">
                    <div><p className="font-medium text-fg">Hook</p><p>{scriptResult.hook}</p></div>
                    <div><p className="font-medium text-fg">Description</p><p className="whitespace-pre-line">{scriptResult.description}</p></div>
                    <div><p className="font-medium text-fg">Script flow</p><ol className="mt-1 space-y-1">{scriptResult.outline.map((item, index) => <li key={item}>{index + 1}. {item}</li>)}</ol></div>
                    <div><p className="font-medium text-fg">CTA</p><p>{scriptResult.cta}</p></div>
                  </div>
                </div>
              )}
              <div>
                <p className="label">{scriptResult ? 'Change the language or write it again' : 'Language'}</p>
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => {
                      setWritingLanguage('english')
                      invalidateGeneration()
                    }}
                    className={'btn btn-sm ' + (writingLanguage === 'english' ? 'border border-line-strong bg-hover text-fg' : 'btn-ghost')}
                  >
                    English
                  </button>
                  <button
                    onClick={() => {
                      setWritingLanguage('hinglish')
                      invalidateGeneration()
                    }}
                    className={'btn btn-sm ' + (writingLanguage === 'hinglish' ? 'border border-line-strong bg-hover text-fg' : 'btn-ghost')}
                  >
                    Hinglish
                  </button>
                  <button onClick={generateWriting} disabled={!topic.trim() || generating} className="btn btn-secondary btn-sm ml-auto">
                    <PenLine className="h-3.5 w-3.5" strokeWidth={1.5} /> {generating ? 'Writing' : 'Write a script'}
                  </button>
                </div>
              </div>
              {scriptError && <p role="alert" className="rounded-lg border border-negative/30 bg-negative-soft px-3 py-2 text-[13px] text-fg">{scriptError}</p>}
            </div>
            <div className="shrink-0 flex gap-3 border-t border-line bg-card p-5">
              <button onClick={() => setShowGenerator(false)} className="btn btn-secondary flex-1">Cancel</button>
              <button onClick={createProject} disabled={!topic.trim() || generating} className="btn btn-primary flex-1">
                {generating ? 'Creating' : 'Create project'}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {selectedProject && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={(event) => event.target === event.currentTarget && setSelectedProject(null)}><div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-line bg-card"><div className="flex items-start justify-between border-b border-line p-5"><div><span className="meta">{stages[selectedProject.status].title}</span><h2 className="mt-1.5 text-lg font-medium text-fg">{selectedProject.title}</h2></div><button onClick={() => setSelectedProject(null)} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-3 transition-colors hover:bg-raised hover:text-fg" aria-label="Close"><X className="h-5 w-5" strokeWidth={1.5} /></button></div><div className="overflow-y-auto p-5"><p className="text-sm leading-6 text-fg-2">{selectedProject.description}</p><div className="mt-6 grid gap-3 sm:grid-cols-2">{selectedProject.demand !== undefined && <div className="rounded-lg border border-line bg-canvas p-4"><p className="text-[13px] text-fg-3">Audience demand</p><p className="mt-2 text-2xl font-medium text-fg tabular-nums">{selectedProject.demand}<span className="text-sm text-fg-3">/100</span></p></div>}<div className="rounded-lg border border-line bg-canvas p-4"><p className="text-[13px] text-fg-3">Next step</p><p className="mt-2 text-sm text-fg">{stages[selectedProject.status].description}</p></div></div><h3 className="mt-6 text-sm font-medium text-fg">Video outline</h3><ol className="mt-3 space-y-2">{(selectedProject.outline || []).map((step, index) => <li key={step} className="flex gap-3 text-sm text-fg-2"><span className="w-5 shrink-0 font-mono text-fg-3 tabular-nums">{String(index + 1).padStart(2, '0')}</span>{step}</li>)}</ol><ProjectScript project={selectedProject} /></div><div className="flex gap-3 border-t border-line p-5"><button onClick={() => setSelectedProject(null)} className="btn btn-secondary">Close</button><button onClick={() => moveProject(selectedProject._id, 1)} disabled={selectedProject.status === 'published'} className="btn btn-primary ml-auto">Move to next stage <ArrowRight className="h-4 w-4" strokeWidth={1.5} /></button></div></div></div>}
    </div>
  )
}

function ProjectScript({ project }: { project: Project }) {
  const script = project.script
  const fallbackHook = project.outline?.[0] ?? `In this video, we'll cover ${project.title}.`
  const fallbackCta = 'If this helped, like the video, subscribe, and share your questions in the comments.'

  return <section className="mt-8 rounded-lg border border-line bg-canvas p-4">
    <p className="text-sm font-medium text-fg">Script draft</p>
    <p className="mt-1 text-[13px] text-fg-3">Use this while recording, then edit it in your own voice</p>
    <div className="mt-4 space-y-4 text-sm leading-6 text-fg-2">
      <div><p className="text-xs font-medium text-accent-ink">Hook</p><p>{script?.hook ?? fallbackHook}</p></div>
      {script?.description && <div><p className="text-xs font-medium text-accent-ink">Description</p><p className="whitespace-pre-line">{script.description}</p></div>}
      <div><p className="text-xs font-medium text-accent-ink">Talking points</p><ol className="mt-1 space-y-1">{(script?.outline ?? project.outline ?? []).map((step, index) => <li key={step}>{index + 1}. {step}</li>)}</ol></div>
      <div><p className="text-xs font-medium text-accent-ink">CTA</p><p>{script?.cta ?? fallbackCta}</p></div>
    </div>
  </section>
}
