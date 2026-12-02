'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, LoaderCircle, ScanText } from 'lucide-react'
import { cn } from '@/lib/utils'

const steps = [
  'Reading sample comments',
  'Grouping repeated questions',
  'Ranking topics by demand',
]

export function LiveAnalysisDemo() {
  const [running, setRunning] = useState(false)
  const [completedSteps, setCompletedSteps] = useState(0)
  const [complete, setComplete] = useState(false)

  useEffect(() => {
    if (!running) return
    const timers = steps.map((_, index) => window.setTimeout(() => setCompletedSteps(index + 1), (index + 1) * 850))
    const finish = window.setTimeout(() => { setRunning(false); setComplete(true) }, 2900)
    return () => { timers.forEach(window.clearTimeout); window.clearTimeout(finish) }
  }, [running])

  const start = () => {
    setComplete(false)
    setCompletedSteps(0)
    setRunning(true)
  }

  if (complete) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-[13px]">
        <span className="inline-flex items-center gap-1.5 text-fg-2">
          <Check className="h-4 w-4 text-positive" strokeWidth={1.5} /> 12 sample topics ranked
        </span>
        <Link href="/audience" className="font-medium text-accent-ink transition-colors hover:text-fg">
          View insights
        </Link>
        <button onClick={start} className="text-fg-3 transition-colors hover:text-fg">
          Run again
        </button>
      </div>
    )
  }

  return (
    <div className="relative">
      <button onClick={start} disabled={running} className="btn btn-secondary">
        {running ? <LoaderCircle className="h-4 w-4 animate-spin text-fg-2" strokeWidth={1.5} /> : <ScanText className="h-4 w-4 text-fg-2" strokeWidth={1.5} />}
        {running ? 'Analyzing sample comments' : 'Run sample analysis'}
      </button>

      {running && (
        <div role="status" className="absolute right-0 top-11 z-10 w-72 rounded-xl border border-line-strong bg-card p-3 shadow-[0_12px_32px_rgb(0_0_0/0.4)]">
          <ol className="space-y-1.5">
            {steps.map((step, index) => (
              <li
                key={step}
                className={cn(
                  'flex items-center gap-2 text-[13px] transition-colors',
                  index < completedSteps ? 'text-fg-2' : index === completedSteps ? 'text-fg' : 'text-fg-3'
                )}
              >
                <span className="flex h-4 w-4 items-center justify-center">
                  {index < completedSteps ? (
                    <Check className="h-3.5 w-3.5 text-positive" strokeWidth={1.5} />
                  ) : index === completedSteps ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                  ) : (
                    <span className="h-1 w-1 rounded-full bg-fg-3" />
                  )}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <p className="mt-2 border-t border-line pt-2 text-xs text-fg-3">Demo data, nothing leaves this page</p>
        </div>
      )}
    </div>
  )
}
