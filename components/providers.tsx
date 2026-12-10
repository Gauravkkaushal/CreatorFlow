'use client'

import { SessionProvider, useSession } from 'next-auth/react'
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'

/** Signing in as someone else in another tab must not leave this tab showing the previous account's data. */
function ResetOnAccountChange() {
  const { data, status } = useSession()
  const queryClient = useQueryClient()
  const lastUserId = useRef<string | null>(undefined)
  const userId = data?.user?.id ?? null

  useEffect(() => {
    if (status === 'loading') return
    if (lastUserId.current !== undefined && lastUserId.current !== userId) void queryClient.resetQueries()
    lastUserId.current = userId
  }, [status, userId, queryClient])

  return null
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            retry: 1,
          },
        },
      })
  )

  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>
        <ResetOnAccountChange />
        {children}
      </QueryClientProvider>
    </SessionProvider>
  )
}
