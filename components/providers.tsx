'use client'

import { SessionProvider, useSession } from 'next-auth/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'

const newQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000, // 1 minute
        retry: 1,
      },
    },
  })

/**
 * One query cache per account. Signing in as someone else in another tab must not leave this tab showing
 * the previous account's data, or let that account's unfinished saves write into the new one's cache.
 */
function AccountQueries({ children }: { children: React.ReactNode }) {
  const { data, status } = useSession()
  const userId = data?.user?.id ?? null
  const [cache, setCache] = useState(() => ({ userId: undefined as string | null | undefined, number: 0, client: newQueryClient() }))

  if (status !== 'loading' && cache.userId !== userId) {
    // The first answer only says who this cache belongs to
    setCache(cache.userId === undefined ? { ...cache, userId } : { userId, number: cache.number + 1, client: newQueryClient() })
  }

  return (
    <QueryClientProvider key={cache.number} client={cache.client}>
      {children}
    </QueryClientProvider>
  )
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AccountQueries>{children}</AccountQueries>
    </SessionProvider>
  )
}
