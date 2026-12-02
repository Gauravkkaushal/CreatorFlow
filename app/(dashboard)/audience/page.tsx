'use client'

import { useState } from 'react'
import { ArrowRight, Check, ChevronDown, MessageSquare, ScanText, Search, ThumbsUp } from 'lucide-react'
import Link from 'next/link'
import { DEMO_TOPICS, DEMO_VIDEOS, isClientDemoMode } from '@/lib/demo-mode'
import { EmptyState } from '@/components/dashboard/empty-state'
import { useInsights, useAnalyzeComments } from '@/lib/use-insights'
import { cn, formatRelativeTime } from '@/lib/utils'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'

const isDemo = isClientDemoMode()

type Question = { id: string; text: string; videoId?: string; author?: string; likes?: number; answered: boolean }

// ─── Mock sentiment data ───────────────────────────────────────────────────
const SENTIMENT = { positive: 62, neutral: 24, negative: 14 }
const KEYWORDS = [
  { word: 'JWT', count: 23 }, { word: 'authentication', count: 21 },
  { word: 'React', count: 19 }, { word: 'Server Components', count: 17 },
  { word: 'Node.js', count: 15 }, { word: 'TypeScript', count: 13 },
  { word: 'Next.js', count: 12 }, { word: 'file uploads', count: 11 },
  { word: 'GraphQL', count: 9 }, { word: 'REST API', count: 8 },
]

const QUESTIONS: Question[] = [
  { id: 'q1', text: 'How do I implement JWT refresh tokens?', videoId: 'demo-video-1', author: 'Alex Chen', likes: 45, answered: false },
  { id: 'q2', text: 'What is the secure way to store JWTs in a browser?', videoId: 'demo-video-1', author: 'Tom Wilson', likes: 26, answered: false },
  { id: 'q3', text: 'When should I use Server Components vs Client Components?', videoId: 'demo-video-2', author: 'James Kim', likes: 41, answered: false },
  { id: 'q4', text: 'How do Server Components affect bundle size?', videoId: 'demo-video-2', author: 'Rachel Brown', likes: 35, answered: false },
  { id: 'q5', text: 'How to upload files to AWS S3 from Node.js?', videoId: 'demo-video-1', author: 'Maria Garcia', likes: 38, answered: true },
  { id: 'q6', text: 'What is Multer and how do I use it?', videoId: 'demo-video-3', author: 'David Lee', likes: 29, answered: false },
]

export default function AudiencePage() {
  const [selectedVideo, setSelectedVideo] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'topics' | 'questions' | 'keywords'>('topics')
  const [generatingIdea, setGeneratingIdea] = useState<string | null>(null)

  const insights = useInsights(!isDemo)
  const analyze = useAnalyzeComments()
  const topics = isDemo ? DEMO_TOPICS : insights.data?.topics ?? []
  const questions: Question[] = isDemo
    ? QUESTIONS
    : topics.flatMap((t) => t.commonQuestions.map((text, i) => ({ id: `${t._id}-${i}`, text, answered: false })))

  const filteredQuestions = questions.filter((q) => {
    const matchVideo = selectedVideo === 'all' || q.videoId === selectedVideo
    const matchSearch = !searchQuery || q.text.toLowerCase().includes(searchQuery.toLowerCase())
    return matchVideo && matchSearch
  })

  const handleGenerateIdea = (topicId: string) => {
    setGeneratingIdea(topicId)
    setTimeout(() => setGeneratingIdea(null), 1500)
  }

  const maxKeyword = KEYWORDS[0].count

  const analyzeButton = (
    <button onClick={() => analyze.mutate()} disabled={analyze.isPending} className="btn btn-primary">
      <ScanText className="h-4 w-4" strokeWidth={1.5} />
      {analyze.isPending ? 'Analyzing comments, up to a minute' : insights.data ? 'Analyze again' : 'Analyze comments'}
    </button>
  )
  const analyzeError = analyze.error && (
    <div role="alert" className="rounded-xl border border-negative/30 bg-negative-soft px-5 py-4 text-sm text-fg">{analyze.error.message}</div>
  )

  if (!isDemo && !insights.data) {
    return (
      <div className="space-y-8">
        <PageHeader title="Audience" description="What your viewers keep asking for, grouped and ranked" />
        {analyzeError}
        {insights.isLoading ? (
          <div role="status" className="surface flex items-center justify-center gap-3 py-12 text-sm text-fg-2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-line-strong border-t-fg-2" /> Loading audience insights
          </div>
        ) : insights.error ? (
          <div role="alert" className="rounded-xl border border-negative/30 bg-negative-soft px-5 py-4 text-sm text-fg">{insights.error.message}</div>
        ) : (
          <EmptyState icon={MessageSquare} title="No audience analysis yet" description="Analyze the comments on your 5 latest videos to find the topics and questions your viewers keep raising.">
            <div className="mt-5">{analyzeButton}</div>
          </EmptyState>
        )}
      </div>
    )
  }

  const stats = [
    { label: 'Comments analyzed', value: isDemo ? 847 : insights.data?.totalComments ?? 0 },
    { label: 'Topics found', value: isDemo ? 12 : topics.length },
    { label: 'Unanswered questions', value: isDemo ? 5 : questions.length },
    { label: 'Video ideas suggested', value: isDemo ? 8 : topics.reduce((n, t) => n + t.suggestedIdeas.length, 0) },
  ]

  const tabs = [
    { key: 'topics', label: 'Topics' },
    { key: 'questions', label: 'Unanswered questions' },
    { key: 'keywords', label: 'Video ideas' },
  ] as const

  return (
    <div className="space-y-8">
      <PageHeader
        title="Audience"
        description={isDemo ? 'Sample analysis of 847 comments on DevFold Studio' : 'What your viewers keep asking for, grouped and ranked'}
        actions={
          isDemo ? (
            <Link href="/integrations" className="btn btn-primary">Connect your channel</Link>
          ) : (
            <>
              {insights.data && <span className="meta">Analyzed {formatRelativeTime(insights.data.analyzedAt)}</span>}
              {analyzeButton}
            </>
          )
        }
      />

      {analyzeError}

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="surface flex flex-col-reverse gap-2 p-5">
            <dt className="text-[13px] text-fg-3">{stat.label}</dt>
            <dd className="text-[28px] font-medium leading-none text-fg tabular-nums">{stat.value.toLocaleString('en-US')}</dd>
          </div>
        ))}
      </dl>

      {/* Keywords and sentiment (demo only: the AI analysis does not produce these yet) */}
      {isDemo && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className="surface p-6">
            <SectionHeader title="Most requested in comments" caption="Mentions per keyword across your last 3 videos" />
            <ol className="mt-6 space-y-3">
              {KEYWORDS.map((kw, index) => (
                <li key={kw.word} className="grid grid-cols-[24px_minmax(0,140px)_minmax(0,1fr)_32px] items-center gap-3">
                  <span className="meta">{String(index + 1).padStart(2, '0')}</span>
                  <span className={cn('truncate text-sm', index === 0 ? 'text-fg' : 'text-fg-2')}>{kw.word}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-raised">
                    <span
                      className={cn('block h-full rounded-full', index === 0 ? 'bg-accent' : 'bg-fg-3/60')}
                      style={{ width: `${(kw.count / maxKeyword) * 100}%` }}
                    />
                  </span>
                  <span className="text-right font-mono text-[13px] text-fg-2 tabular-nums">{kw.count}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="surface p-6">
            <SectionHeader title="Sentiment" caption="847 comments across 3 videos" />
            <div className="mt-6 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              <span className="bg-positive" style={{ flexGrow: SENTIMENT.positive }} />
              <span className="bg-fg-3/60" style={{ flexGrow: SENTIMENT.neutral }} />
              <span className="bg-negative" style={{ flexGrow: SENTIMENT.negative }} />
            </div>
            <dl className="mt-6 space-y-3">
              {[
                { label: 'Positive', pct: SENTIMENT.positive, dot: 'bg-positive' },
                { label: 'Neutral', pct: SENTIMENT.neutral, dot: 'bg-fg-3/60' },
                { label: 'Negative', pct: SENTIMENT.negative, dot: 'bg-negative' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between text-sm">
                  <dt className="flex items-center gap-2 text-fg-2"><span className={cn('h-2 w-2 rounded-full', row.dot)} />{row.label}</dt>
                  <dd className="font-mono text-fg tabular-nums">{row.pct}%</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}

      <section className="surface overflow-hidden">
        <div role="tablist" className="flex gap-6 overflow-x-auto border-b border-line px-6">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                '-mb-px h-12 shrink-0 border-b-2 text-sm transition-colors',
                activeTab === tab.key ? 'border-accent text-fg' : 'border-transparent text-fg-3 hover:text-fg-2'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'topics' && (
          <ol className="divide-y divide-line">
            {topics.map((topic, i) => (
              <li key={topic._id} className="grid gap-4 p-6 md:grid-cols-[32px_minmax(0,1fr)_auto] md:items-start">
                <span className="meta pt-1">{String(i + 1).padStart(2, '0')}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h3 className="text-[15px] font-medium text-fg">{topic.name}</h3>
                    <span className="meta">{topic.commentCount} mentions · demand {topic.priorityScore}</span>
                  </div>
                  <p className="mt-1.5 max-w-2xl text-sm leading-6 text-fg-2">{topic.summary}</p>
                  {topic.commonQuestions.length > 0 && (
                    <ul className="mt-3 space-y-1 border-l border-line pl-3">
                      {topic.commonQuestions.slice(0, 2).map((q, qi) => (
                        <li key={qi} className="text-[13px] leading-5 text-fg-3">{q}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <Link
                  href={`/content-planner?topic=${encodeURIComponent(topic.name)}`}
                  onClick={() => handleGenerateIdea(topic._id)}
                  className={cn('btn btn-sm', i === 0 ? 'btn-primary' : 'btn-secondary', generatingIdea === topic._id && 'cursor-wait opacity-70')}
                >
                  {generatingIdea === topic._id ? 'Opening planner' : 'Plan a video'}
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              </li>
            ))}
          </ol>
        )}

        {activeTab === 'questions' && (
          <div className="space-y-4 p-6">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-3" strokeWidth={1.5} />
                <input
                  type="search"
                  aria-label="Search questions"
                  placeholder="Search questions"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="field pl-9"
                />
              </div>
              {isDemo && (
                <div className="relative sm:w-72">
                  <select aria-label="Filter by video" value={selectedVideo} onChange={(e) => setSelectedVideo(e.target.value)} className="field appearance-none pr-8">
                    <option value="all">All videos</option>
                    {DEMO_VIDEOS.map((v) => (
                      <option key={v.id} value={v.id}>{v.title}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-3" strokeWidth={1.5} />
                </div>
              )}
            </div>
            {filteredQuestions.length === 0 ? (
              <p className="py-8 text-center text-sm text-fg-3">No questions match that search</p>
            ) : (
              <ul className="divide-y divide-line rounded-lg border border-line">
                {filteredQuestions.map((q) => {
                  const video = DEMO_VIDEOS.find((v) => v.id === q.videoId)
                  return (
                    <li key={q.id} className="flex items-start gap-4 px-4 py-3.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-fg">{q.text}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[13px] text-fg-3">
                          {q.author && <span>{q.author}</span>}
                          {q.likes !== undefined && <span className="meta inline-flex items-center gap-1"><ThumbsUp className="h-3 w-3" strokeWidth={1.5} />{q.likes}</span>}
                          {video && <span className="truncate">on {video.title}</span>}
                        </p>
                      </div>
                      {q.answered ? (
                        <span className="inline-flex shrink-0 items-center gap-1 pt-1 text-[13px] text-fg-3"><Check className="h-3.5 w-3.5 text-positive" strokeWidth={1.5} /> Answered</span>
                      ) : (
                        <Link href={`/content-planner?topic=${encodeURIComponent(q.text)}`} className="btn btn-secondary btn-sm shrink-0">
                          Answer in a video
                        </Link>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}

        {activeTab === 'keywords' && (
          <div className="grid gap-4 p-6 sm:grid-cols-2">
            {topics.map((topic) => (
              <div key={topic._id} className="flex flex-col rounded-lg border border-line bg-canvas/50 p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-sm font-medium text-fg">{topic.name}</h3>
                  <span className="meta shrink-0">{topic.commentCount} requests</span>
                </div>
                <ul className="mt-3 flex-1 space-y-1.5">
                  {topic.suggestedIdeas.map((idea, i) => (
                    <li key={i} className="text-[13px] leading-5 text-fg-2">{idea}</li>
                  ))}
                </ul>
                <Link href={`/content-planner?topic=${encodeURIComponent(topic.name)}`} className="mt-4 inline-flex items-center gap-1 text-[13px] text-fg-2 transition-colors hover:text-fg">
                  Plan a video <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
