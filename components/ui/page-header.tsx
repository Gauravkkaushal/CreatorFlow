import { cn } from '@/lib/utils'

/** One header shape for every workspace page: title, one line of context, actions on the right. */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn('flex flex-col gap-4 md:flex-row md:items-end md:justify-between', className)}>
      <div className="min-w-0">
        <h1 className="text-[28px] font-medium leading-tight text-fg">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-fg-2">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

/** Section title used inside pages: a title, optional caption, optional link on the right. */
export function SectionHeader({
  title,
  caption,
  action,
  className,
}: {
  title: string
  caption?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        <h2 className="text-base font-medium text-fg">{title}</h2>
        {caption && <p className="mt-0.5 text-[13px] text-fg-3">{caption}</p>}
      </div>
      {action}
    </div>
  )
}
