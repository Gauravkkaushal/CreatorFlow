'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * A video thumbnail. When there is no image, or it fails to load, it draws a
 * title-card thumbnail in code so the layout never shows a broken image.
 */
export function VideoThumb({ src, title, className }: { src?: string; title: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  const showImage = Boolean(src) && !failed

  if (showImage) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" onError={() => setFailed(true)} className={cn('h-full w-full object-cover', className)} />
  }

  const words = title.split(/[\s:]+/).filter(Boolean)
  const headline = words.slice(0, 3).join(' ')

  return (
    <div aria-hidden="true" className={cn('relative flex h-full w-full flex-col justify-end overflow-hidden bg-[#1d1d20] p-3', className)}>
      <div className="absolute inset-x-0 top-0 h-px bg-white/10" />
      <div className="absolute right-3 top-3 grid grid-cols-3 gap-1 opacity-40">
        {Array.from({ length: 9 }).map((_, i) => (
          <span key={i} className={cn('h-1 w-1 rounded-full', i === 4 ? 'bg-accent-ink' : 'bg-fg-3')} />
        ))}
      </div>
      <span className="mb-1.5 h-1 w-6 rounded-full bg-accent" />
      <span className="line-clamp-2 text-[15px] font-medium leading-tight text-fg">{headline}</span>
    </div>
  )
}
