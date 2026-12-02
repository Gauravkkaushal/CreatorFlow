'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import { Bell, Compass, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search, User, X } from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import { DEMO_CHANNEL, isClientDemoMode } from '@/lib/demo-mode'
import { Logo, LogoMark } from '@/components/brand/logo'
import { allItems, footerItems, growItems, navItems } from '@/components/layout/nav-items'
import { openCommandPalette } from '@/components/layout/command-palette'

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
}

function NavRow({
  href,
  label,
  icon: Icon,
  active,
  collapsed,
  onClick,
}: {
  href: string
  label: string
  icon: typeof Compass
  active: boolean
  collapsed?: boolean
  onClick?: () => void
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      title={collapsed ? label : undefined}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-9 items-center rounded-lg text-sm transition-colors duration-150',
        collapsed ? 'justify-center' : 'gap-2.5 px-2.5',
        active
          ? 'bg-raised text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]'
          : 'text-fg-2 hover:bg-raised/60 hover:text-fg'
      )}
    >
      <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-accent-ink' : 'text-fg-3')} strokeWidth={1.5} />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  )
}

function useChannel() {
  const { data: session } = useSession()
  const isDemo = isClientDemoMode()
  const [channelTitle, setChannelTitle] = useState(
    isDemo ? DEMO_CHANNEL.channelTitle : session?.user?.name ?? 'No channel connected'
  )

  useEffect(() => {
    if (isDemo) return
    fetch('/api/channel')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data?.channelTitle) setChannelTitle(data.data.channelTitle)
        else if (session?.user?.name) setChannelTitle(session.user.name)
      })
      .catch(() => {})
  }, [session, isDemo])

  const connected = isDemo || Boolean(session?.user)
  const status = isDemo ? 'Demo channel' : connected ? 'Connected' : 'Not connected'
  return { channelTitle, connected, status, session }
}

export function DashboardSidebar({ collapsed, onCollapsedChange }: { collapsed: boolean; onCollapsedChange: (collapsed: boolean) => void }) {
  const pathname = usePathname()
  const { channelTitle, connected, status } = useChannel()

  return (
    <aside className={cn('fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-canvas md:flex', collapsed ? 'w-16' : 'w-64')}>
      <div className={cn('flex h-14 shrink-0 items-center', collapsed ? 'justify-center' : 'justify-between pl-4 pr-2')}>
        <Link href="/dashboard" aria-label="CreatorFlow home">
          {collapsed ? <LogoMark /> : <Logo />}
        </Link>
        {!collapsed && (
          <button onClick={() => onCollapsedChange(true)} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-3 transition-colors hover:bg-raised hover:text-fg" aria-label="Collapse sidebar">
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {collapsed ? (
        <div className="flex justify-center pb-2">
          <button onClick={() => onCollapsedChange(false)} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-3 transition-colors hover:bg-raised hover:text-fg" aria-label="Expand sidebar">
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      ) : (
        <div className="mx-3 mt-2 flex items-center gap-2.5 rounded-lg border border-line px-2.5 py-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-raised text-xs font-medium text-fg">
            {getInitials(channelTitle)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium leading-4 text-fg">{channelTitle}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs leading-4 text-fg-3">
              <span className={cn('h-1.5 w-1.5 rounded-full', connected ? 'bg-positive' : 'bg-fg-3')} />
              {status}
            </p>
          </div>
        </div>
      )}

      <nav className={cn('flex-1 overflow-y-auto pb-4', collapsed ? 'px-3 pt-2' : 'px-3 pt-6')}>
        {!collapsed && <p className="mb-2 px-2.5 text-xs text-fg-3">Workspace</p>}
        <div className="space-y-0.5">
          {navItems.map((item) => (
            <NavRow key={item.href} {...item} active={isActive(pathname, item.href)} collapsed={collapsed} />
          ))}
        </div>
        {collapsed ? <div className="mx-2 my-3 border-t border-line" /> : <p className="mb-2 mt-6 px-2.5 text-xs text-fg-3">Grow</p>}
        <div className="space-y-0.5">
          {growItems.map((item) => (
            <NavRow key={item.href} {...item} active={isActive(pathname, item.href)} collapsed={collapsed} />
          ))}
        </div>
      </nav>

      <div className="space-y-0.5 border-t border-line p-3">
        {footerItems.map((item) => (
          <NavRow key={item.href} {...item} active={isActive(pathname, item.href)} collapsed={collapsed} />
        ))}
        <button
          onClick={() => signOut({ callbackUrl: '/' })}
          title={collapsed ? 'Sign out' : undefined}
          className={cn('flex h-9 w-full items-center rounded-lg text-sm text-fg-2 transition-colors duration-150 hover:bg-raised/60 hover:text-fg', collapsed ? 'justify-center' : 'gap-2.5 px-2.5')}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0 text-fg-3" strokeWidth={1.5} />
          {!collapsed && 'Sign out'}
        </button>
      </div>
    </aside>
  )
}

export function DashboardTopNav() {
  const pathname = usePathname()
  const { channelTitle, session } = useChannel()
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const current = allItems.find((item) => isActive(pathname, item.href))

  return (
    <header className="relative flex h-14 shrink-0 items-center gap-3 border-b border-line bg-page px-5 md:px-8">
      <button onClick={() => setShowMobileMenu((value) => !value)} className="-ml-2 flex h-9 w-9 items-center justify-center rounded-lg text-fg-2 hover:bg-raised md:hidden" aria-label={showMobileMenu ? 'Close menu' : 'Open menu'} aria-expanded={showMobileMenu}>
        {showMobileMenu ? <X className="h-5 w-5" strokeWidth={1.5} /> : <Menu className="h-5 w-5" strokeWidth={1.5} />}
      </button>
      <Link href="/dashboard" className="md:hidden" aria-label="CreatorFlow home"><LogoMark /></Link>

      <p className="hidden min-w-0 items-center gap-2 text-sm md:flex">
        <span className="truncate text-fg-3">{channelTitle}</span>
        <span className="text-fg-3">/</span>
        <span className="truncate text-fg">{current?.label ?? 'Home'}</span>
      </p>

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={openCommandPalette}
          className="flex h-9 items-center gap-2 rounded-lg border border-line bg-canvas px-2.5 text-[13px] text-fg-3 transition-colors hover:border-line-strong hover:text-fg sm:w-56"
          aria-label="Search and jump, Control K"
        >
          <Search className="h-4 w-4" strokeWidth={1.5} />
          <span className="hidden whitespace-nowrap sm:inline">Search or jump to…</span>
          <kbd className="meta ml-auto hidden whitespace-nowrap rounded border border-line px-1.5 sm:inline">Ctrl K</kbd>
        </button>
        <button
          onClick={() => setShowNotifications((value) => !value)}
          className="relative flex h-9 w-9 items-center justify-center rounded-lg text-fg-2 transition-colors hover:bg-raised hover:text-fg"
          aria-label="Notifications, 1 unread"
          aria-expanded={showNotifications}
        >
          <Bell className="h-[18px] w-[18px]" strokeWidth={1.5} />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent-ink" />
        </button>
        <Link href="/settings" className="flex h-9 items-center gap-2 rounded-lg pl-1 pr-1 transition-colors hover:bg-raised lg:pr-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-raised text-xs font-medium text-fg">
            {session?.user?.name ? getInitials(session.user.name) : <User className="h-4 w-4 text-fg-2" strokeWidth={1.5} />}
          </span>
          <span className="hidden max-w-32 truncate text-[13px] text-fg-2 lg:block">{session?.user?.name ?? 'Your profile'}</span>
        </Link>
      </div>

      {showMobileMenu && (
        <nav className="absolute left-3 right-3 top-[60px] z-50 space-y-0.5 rounded-xl border border-line-strong bg-card p-2 shadow-[0_12px_32px_rgb(0_0_0/0.4)] md:hidden">
          {allItems.map((item) => (
            <NavRow key={item.href} {...item} active={isActive(pathname, item.href)} onClick={() => setShowMobileMenu(false)} />
          ))}
        </nav>
      )}

      {showNotifications && (
        <div className="absolute right-5 top-[60px] z-50 w-80 rounded-xl border border-line-strong bg-card p-4 shadow-[0_12px_32px_rgb(0_0_0/0.4)] md:right-8">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-fg">Notifications</p>
            <button onClick={() => setShowNotifications(false)} className="text-[13px] text-fg-3 transition-colors hover:text-fg">Dismiss</button>
          </div>
          <p className="mt-3 rounded-lg bg-raised p-3 text-[13px] leading-5 text-fg-2">
            Your audience analysis is ready. 5 new questions could become videos.
          </p>
          <Link href="/audience" onClick={() => setShowNotifications(false)} className="mt-3 inline-flex text-[13px] font-medium text-accent-ink hover:text-fg">
            Review insights
          </Link>
        </div>
      )}
    </header>
  )
}
