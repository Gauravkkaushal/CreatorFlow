'use client'

import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { ArrowRight, Lock } from 'lucide-react'
import { Youtube } from '@/components/icons/youtube'
import { Logo } from '@/components/brand/logo'
import { DEMO_TOPICS, isClientDemoMode } from '@/lib/demo-mode'

export default function SignInPage() {
  const demoAvailable = isClientDemoMode()

  return (
    <div className="grid min-h-screen bg-page lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />

        <div className="my-auto w-full max-w-sm py-16">
          <h1 className="text-[32px] font-medium leading-tight text-fg">Make the videos your viewers ask for</h1>
          <p className="mt-3 text-[15px] leading-6 text-fg-2">
            CreatorFlow reads the comments on your channel, ranks what people keep asking for, and helps you plan, script and schedule the answer.
          </p>

          <div className="mt-8 space-y-3">
            <button onClick={() => signIn('google', { callbackUrl: '/dashboard' })} className="btn btn-primary h-11 w-full">
              <Youtube className="h-5 w-5" />
              Continue with Google
            </button>

            {demoAvailable && (
              <Link href="/dashboard" className="btn btn-secondary h-11 w-full">
                Explore the demo workspace
                <ArrowRight className="h-4 w-4 text-fg-2" strokeWidth={1.5} />
              </Link>
            )}
          </div>

          <p className="mt-6 flex items-start gap-2 text-[13px] leading-5 text-fg-3">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            Read-only access to your channel and comments. Nothing is posted for you.
          </p>
        </div>
      </div>

      <div className="relative hidden overflow-hidden border-l border-line bg-canvas lg:flex lg:items-center lg:justify-center lg:p-12">
        <SignalPreview />
      </div>
    </div>
  )
}

/** A static preview of the product's core output: topics ranked by viewer demand. */
function SignalPreview() {
  return (
    <figure className="w-full max-w-md" aria-label="Example of ranked viewer requests">
      <div className="surface p-5 shadow-[0_24px_64px_rgb(0_0_0/0.45)]">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-fg">What viewers want next</p>
          <span className="meta">847 comments</span>
        </div>
        <ol className="mt-5 space-y-4">
          {DEMO_TOPICS.map((topic, index) => (
            <li key={topic._id}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="flex min-w-0 items-baseline gap-3">
                  <span className="meta">{String(index + 1).padStart(2, '0')}</span>
                  <span className="truncate text-sm text-fg">{topic.name}</span>
                </span>
                <span className="font-mono text-sm text-fg-2 tabular-nums">{topic.priorityScore}</span>
              </div>
              <div className="ml-7 mt-2 h-1 overflow-hidden rounded-full bg-raised">
                <div className={index === 0 ? 'h-full rounded-full bg-accent' : 'h-full rounded-full bg-fg-3/60'} style={{ width: `${topic.priorityScore}%` }} />
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-6 rounded-lg border border-line bg-canvas p-3">
          <p className="text-[13px] text-fg-3">Alex Chen</p>
          <p className="mt-0.5 text-sm text-fg">{DEMO_TOPICS[0].representativeComments[0]}</p>
        </div>
      </div>
      <figcaption className="meta mt-4 text-center">Sample data from the demo channel</figcaption>
    </figure>
  )
}
