import Link from 'next/link'
import { ArrowRight, ThumbsUp } from 'lucide-react'
import { getInitials } from '@/lib/utils'

export type ViewerComment = { text: string; author?: string; likes?: number }

/**
 * The home screen's one rich moment: the topic viewers ask for most,
 * shown as the actual comments that asked for it, next to its demand score.
 */
export function OpportunityPanel({
  eyebrow,
  name,
  summary,
  mentions,
  score,
  comments,
  question,
}: {
  eyebrow: string
  name: string
  summary: string
  mentions: number
  score: number
  comments: ViewerComment[]
  question?: string
}) {
  return (
    <section className="surface grid grid-cols-1 overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
      <div className="flex flex-col p-6 md:p-8">
        <p className="meta">{eyebrow}</p>
        <h2 className="mt-3 max-w-xl text-2xl font-medium leading-tight text-fg md:text-[28px]">{name}</h2>
        <p className="mt-3 max-w-xl text-sm leading-6 text-fg-2">{summary}</p>

        <dl className="mt-8 flex items-end gap-10">
          <div>
            <dt className="text-[13px] text-fg-3">Demand score</dt>
            <dd className="mt-1 flex items-baseline gap-1 tabular-nums">
              <span className="text-5xl font-medium leading-none text-fg">{score}</span>
              <span className="font-mono text-sm text-fg-3">/100</span>
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-fg-3">Viewer requests</dt>
            <dd className="mt-1 text-2xl font-medium leading-none text-fg tabular-nums">{mentions}</dd>
          </div>
        </dl>
        <div className="mt-4 h-1 max-w-sm overflow-hidden rounded-full bg-raised" aria-hidden="true">
          <div className="h-full rounded-full bg-accent" style={{ width: `${score}%` }} />
        </div>

        <div className="mt-8 flex flex-wrap gap-2 lg:mt-auto lg:pt-8">
          <Link href={`/content-planner?topic=${encodeURIComponent(name)}`} className="btn btn-primary">
            Plan this video <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
          <Link href="/audience" className="btn btn-secondary">
            See all feedback
          </Link>
        </div>
      </div>

      <div className="border-t border-line bg-canvas/60 p-6 md:p-8 lg:border-l lg:border-t-0">
        <p className="text-[13px] text-fg-3">What viewers wrote</p>
        <ul className="mt-4 space-y-3">
          {comments.slice(0, 3).map((comment, index) => (
            <li key={index} className="flex gap-3 rounded-lg border border-line bg-card p-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-raised text-[11px] font-medium text-fg-2">
                {comment.author ? getInitials(comment.author) : '?'}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] text-fg-2">{comment.author ?? 'Viewer'}</p>
                <p className="mt-0.5 text-sm leading-5 text-fg">{comment.text}</p>
                {comment.likes !== undefined && (
                  <p className="meta mt-1.5 flex items-center gap-1">
                    <ThumbsUp className="h-3 w-3" strokeWidth={1.5} /> {comment.likes}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
        {question && (
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-[13px] text-fg-3">Asked most often</p>
            <p className="mt-1 text-sm text-fg">{question}</p>
          </div>
        )}
      </div>
    </section>
  )
}
