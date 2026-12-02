import { cn } from '@/lib/utils'

/** A comment bubble with a play mark inside: viewer comments turned into videos. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('h-6 w-6 text-accent', className)}>
      <path
        fill="currentColor"
        d="M6 3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6.6l-4.2 3.15A.75.75 0 0 1 6 20.55V18a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z"
      />
      <path fill="#fff" d="M10 7.9v5.2c0 .5.55.8.97.54l4.15-2.6a.64.64 0 0 0 0-1.08l-4.15-2.6A.64.64 0 0 0 10 7.9Z" />
    </svg>
  )
}

export function Logo({ showWordmark = true, className }: { showWordmark?: boolean; className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      {showWordmark && <span className="text-[17px] font-medium leading-none text-fg">CreatorFlow</span>}
    </span>
  )
}
