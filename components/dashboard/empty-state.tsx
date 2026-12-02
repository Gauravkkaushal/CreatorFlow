import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'

export function EmptyState({
  icon: Icon,
  title,
  description,
  href,
  cta,
  children,
}: {
  icon: LucideIcon
  title: string
  description: string
  href?: string
  cta?: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line-strong bg-card px-6 py-12 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-raised text-fg-2">
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
      </span>
      <h2 className="mt-4 text-base font-medium text-fg">{title}</h2>
      <p className="mt-1 max-w-md text-sm leading-6 text-fg-2">{description}</p>
      {href && cta && (
        <Link href={href} className="btn btn-primary mt-5">
          {cta}
        </Link>
      )}
      {children}
    </div>
  )
}
