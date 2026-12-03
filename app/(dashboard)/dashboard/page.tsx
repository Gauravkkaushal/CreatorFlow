import { Suspense } from 'react'
import Link from 'next/link'
import { ArrowRight, Clock3, MessageCircle, Play, Radio, WandSparkles } from 'lucide-react'
import { DEMO_BROADCASTS, DEMO_COMMENTS, DEMO_CONTENT_IDEAS, DEMO_TOPICS, isDemoMode } from '@/lib/demo-mode'
import { cn, formatDateTime, formatNumber } from '@/lib/utils'
import { auth } from '@/lib/auth'
import { getLatestAnalysis } from '@/lib/analysis'
import type { IAudienceTopic } from '@/models/AudienceAnalysis'
import { getMyChannel, getMyVideos, YouTubeApiError } from '@/services/youtube'
import { youtubeAccess } from '@/lib/youtube-access'
import { LiveAnalysisDemo } from '@/components/dashboard/live-analysis-demo'
import { EmptyState } from '@/components/dashboard/empty-state'
import { VideoThumb } from '@/components/ui/video-thumb'
import { OpportunityPanel } from '@/components/dashboard/opportunity-panel'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Home' }

const stages = [
  { label: 'Ideas', count: 3, tone: 'bg-fg-3/50' },
  { label: 'Writing', count: 2, tone: 'bg-fg-3' },
  { label: 'Producing', count: 1, tone: 'bg-fg-2' },
  { label: 'Scheduled', count: 1, tone: 'bg-accent' },
]

const week = [
  { day: 'Today', task: 'Review the JWT video outline', live: false },
  { day: 'Wed', task: 'Film React Server Components', live: false },
  { day: 'Fri', task: 'Live Q&A at 6:00 PM', live: true },
]

const linkClass = 'inline-flex items-center gap-1 text-[13px] text-fg-2 transition-colors hover:text-fg'

export default function DashboardPage() {
  if (isDemoMode()) return <DemoHome />

  // auth() reads cookies, so the live view must stream inside Suspense (Next 16 prerendering)
  return (
    <Suspense
      fallback={
        <div role="status" className="flex items-center justify-center gap-3 py-24 text-sm text-fg-2">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-line-strong border-t-fg-2" /> Loading your channel
        </div>
      }
    >
      <LiveHome />
    </Suspense>
  )
}

async function LiveHome() {
  const session = await auth()
  const access = youtubeAccess(session)
  const token = access.token
  let loadError: string | null = access.problem?.message ?? null
  let needsSignIn = Boolean(access.problem)
  let loaded = false
  const [channel, videos] = token
    ? await Promise.all([getMyChannel(token), getMyVideos(token, 4)])
        .then((r) => {
          loaded = true
          return r
        })
        .catch((err) => {
          console.error('[dashboard] YouTube load failed', err)
          // YouTubeApiError messages say what to do (quota, API not enabled, missing permission)
          loadError = err instanceof YouTubeApiError ? err.message : 'Could not load your YouTube data right now. Refresh in a moment.'
          needsSignIn = err instanceof YouTubeApiError && (err.status === 401 || err.status === 403)
          return [null, []] as const
        })
    : ([null, []] as const)

  const analysis = await getLatestAnalysis(session?.user?.id).catch((err) => {
    console.error('[dashboard] analysis load failed', err)
    return null
  })
  // Don't trust the model's sort order
  const opportunity = analysis?.topics.reduce<IAudienceTopic | undefined>(
    (best, t) => (!best || t.priorityScore > best.priorityScore ? t : best),
    undefined
  )

  return (
    <div className="space-y-8">
      <PageHeader
        title="What to make next"
        description={channel ? `${channel.channelTitle}, ranked from what your viewers ask for in the comments` : 'Ranked from what your viewers ask for in the comments'}
      />

      {loadError && (
        <div role="alert" className="rounded-xl border border-negative/30 bg-negative-soft px-5 py-4 text-sm text-fg">
          {loadError} {needsSignIn && <a href="/auth/signin" className="font-medium text-accent-ink underline underline-offset-2">Sign in</a>}
        </div>
      )}

      {loaded && !channel && (
        <div role="alert" className="rounded-xl border border-line bg-raised px-5 py-4 text-sm text-fg">
          This Google account has no YouTube channel yet. Sign in with the Google account (or Brand Account) that owns your channel.{' '}
          <a href="/auth/signin" className="font-medium text-accent-ink underline underline-offset-2">Switch account</a>
        </div>
      )}

      {channel && (
        <section className="surface flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={channel.thumbnailUrl} alt="" className="h-14 w-14 rounded-full border border-line" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-medium text-fg">{channel.channelTitle}</h2>
            <p className="mt-0.5 line-clamp-1 text-sm text-fg-2">{channel.channelDescription || 'Your connected YouTube channel'}</p>
          </div>
          <dl className="flex gap-8">
            <div className="flex flex-col-reverse"><dt className="text-[13px] text-fg-3">Subscribers</dt><dd className="text-2xl font-medium text-fg tabular-nums">{formatNumber(channel.subscriberCount)}</dd></div>
            <div className="flex flex-col-reverse"><dt className="text-[13px] text-fg-3">Videos</dt><dd className="text-2xl font-medium text-fg tabular-nums">{formatNumber(channel.videoCount)}</dd></div>
          </dl>
        </section>
      )}

      {opportunity && (
        <OpportunityPanel
          eyebrow="Top request from your comments"
          name={opportunity.name}
          summary={opportunity.summary}
          mentions={opportunity.commentCount}
          score={opportunity.priorityScore}
          comments={opportunity.representativeComments.map((text) => ({ text }))}
          question={opportunity.commonQuestions[0]}
        />
      )}

      {channel && (
        <section className="space-y-4">
          <SectionHeader
            title="Latest uploads"
            caption="How your newest videos are doing"
            action={<Link href="/video-management" className={linkClass}>All videos <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} /></Link>}
          />
          {videos.length === 0 ? (
            <EmptyState icon={Play} title="No videos yet" description="Upload your first video to YouTube and it will show up here." />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {videos.map((video) => (
                <a key={video.id} href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noopener noreferrer" className="surface group overflow-hidden transition-colors hover:border-line-strong">
                  <div className="aspect-video w-full"><VideoThumb src={video.thumbnailUrl} title={video.title} /></div>
                  <div className="p-4">
                    <p className="line-clamp-2 text-sm leading-5 text-fg">{video.title}</p>
                    <p className="meta mt-3">
                      {formatNumber(video.viewCount ?? 0)} views · {formatNumber(video.likeCount ?? 0)} likes · {formatNumber(video.commentCount ?? 0)} comments
                    </p>
                  </div>
                </a>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {!opportunity && (
          <EmptyState icon={MessageCircle} title="No audience insights yet" description="Analyze your latest comments to find what your viewers keep asking for." href="/audience" cta="Analyze comments" />
        )}
        <EmptyState icon={WandSparkles} title="Plan your first video" description="Turn an idea into a title, outline and script with the planner." href="/content-planner" cta="Open the planner" />
      </div>
    </div>
  )
}

function DemoHome() {
  const opportunity = DEMO_TOPICS[0]
  const nextStream = DEMO_BROADCASTS[0]
  const comments = opportunity.representativeComments.map((text) => {
    const match = DEMO_COMMENTS.find((c) => c.text === text)
    return { text, author: match?.authorName, likes: match?.likeCount }
  })
  const totalStages = stages.reduce((sum, stage) => sum + stage.count, 0)

  return (
    <div className="space-y-8">
      <PageHeader
        title="What to make next"
        description="Ranked from 847 comments on your last 3 videos"
        actions={<LiveAnalysisDemo />}
      />

      <OpportunityPanel
        eyebrow="Top request this week"
        name={opportunity.name}
        summary={opportunity.summary}
        mentions={opportunity.commentCount}
        score={opportunity.priorityScore}
        comments={comments}
        question={opportunity.commonQuestions[0]}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-8">
          <section className="surface p-6">
            <SectionHeader
              title="Pipeline"
              caption={`${totalStages} videos in progress`}
              action={<Link href="/content-planner" className={linkClass}>Open board <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} /></Link>}
            />
            <div className="mt-6 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              {stages.map((stage) => (
                <div key={stage.label} className={stage.tone} style={{ flexGrow: stage.count }} />
              ))}
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-y-4 sm:grid-cols-4">
              {stages.map((stage) => (
                <Link key={stage.label} href="/content-planner" className="group">
                  <dt className="flex items-center gap-2 text-[13px] text-fg-3 transition-colors group-hover:text-fg-2">
                    <span className={cn('h-2 w-2 rounded-full', stage.tone)} /> {stage.label}
                  </dt>
                  <dd className="mt-1 text-2xl font-medium text-fg tabular-nums">{stage.count}</dd>
                </Link>
              ))}
            </dl>
          </section>

          <section className="space-y-4">
            <SectionHeader
              title="Continue where you left off"
              action={<Link href="/content-planner" className={linkClass}>All projects <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} /></Link>}
            />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {DEMO_CONTENT_IDEAS.map((idea) => (
                <Link key={idea._id} href="/content-planner" className="surface group flex flex-col p-5 transition-colors hover:border-line-strong hover:bg-raised/40">
                  <div className="flex items-center justify-between">
                    <span className="tag">{idea.status === 'approved' ? 'Approved' : 'Draft'}</span>
                    <span className="meta">{idea.outline.length} outline steps</span>
                  </div>
                  <p className="mt-4 line-clamp-2 text-[15px] leading-6 text-fg">{idea.title}</p>
                  <ol className="mt-4 space-y-1.5 border-l border-line pl-3">
                    {idea.outline.slice(0, 3).map((step, index) => (
                      <li key={step} className="flex gap-2 text-[13px] leading-5 text-fg-3">
                        <span className="font-mono tabular-nums">{String(index + 1).padStart(2, '0')}</span>
                        <span className="truncate">{step}</span>
                      </li>
                    ))}
                  </ol>
                  <span className="mt-5 inline-flex items-center gap-1 text-[13px] text-fg-2 transition-colors group-hover:text-fg">
                    Continue <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="surface p-5">
            <SectionHeader
              title="This week"
              action={<Link href="/calendar" className={linkClass}>Calendar <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} /></Link>}
            />
            <ul className="mt-4 divide-y divide-line">
              {week.map((item) => (
                <li key={item.task} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="meta w-12 shrink-0">{item.day}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-fg">{item.task}</span>
                  {item.live && <Radio className="h-4 w-4 shrink-0 text-accent-ink" strokeWidth={1.5} aria-label="Live stream" />}
                </li>
              ))}
            </ul>
          </section>

          <section className="surface p-5">
            <p className="text-[13px] text-fg-3">Next live stream</p>
            <p className="mt-2 text-[15px] leading-6 text-fg">{nextStream.title}</p>
            <p className="meta mt-2 flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5" strokeWidth={1.5} /> {formatDateTime(nextStream.scheduledStartTime)}
            </p>
            <Link href="/stream-studio" className="btn btn-secondary btn-sm mt-4">
              Prepare stream
            </Link>
          </section>

          <Link href="/audience" className="surface group block p-5 transition-colors hover:border-line-strong">
            <p className="flex items-baseline gap-2">
              <span className="text-2xl font-medium text-fg tabular-nums">11</span>
              <span className="text-sm text-fg">new viewer questions</span>
            </p>
            <p className="mt-1 text-[13px] leading-5 text-fg-3">From your latest comments, not yet answered in a video</p>
            <span className="mt-3 inline-flex items-center gap-1 text-[13px] text-fg-2 transition-colors group-hover:text-fg">
              Review questions <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </span>
          </Link>
        </aside>
      </div>
    </div>
  )
}
