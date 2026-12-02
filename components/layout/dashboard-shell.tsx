'use client'

import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { DashboardSidebar, DashboardTopNav } from '@/components/layout/sidebar'
import { CommandPalette } from '@/components/layout/command-palette'
import { cn } from '@/lib/utils'

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const pathname = usePathname()

  return (
    <div className="h-screen overflow-hidden bg-page text-fg">
      <div className="flex h-full">
        <DashboardSidebar collapsed={collapsed} onCollapsedChange={setCollapsed} />
        <div className={cn('flex min-w-0 flex-1 flex-col', collapsed ? 'md:ml-16' : 'md:ml-64')}>
          <DashboardTopNav />
          <main className="flex-1 overflow-y-auto px-5 py-6 md:px-8 md:py-8">
            {/* Keyed by route so each page eases in on navigation, not only on the first load */}
            <div key={pathname} className="page-enter mx-auto max-w-[1440px]">{children}</div>
          </main>
        </div>
      </div>
      <CommandPalette />
    </div>
  )
}
