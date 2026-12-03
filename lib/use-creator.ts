'use client'

import { useCallback, useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiCall } from '@/lib/use-insights'
import { isClientDemoMode } from '@/lib/demo-mode'
import { DEMO_INBOX, DEMO_LIBRARY } from '@/lib/demo-creator'
import { DEMO_CHANNEL } from '@/lib/demo-mode'
import type { InboxComment } from '@/lib/comments'
import type { YouTubeVideo } from '@/types'

const isDemo = isClientDemoMode()

/** The creator's uploads: the demo catalog in demo mode, otherwise the latest 50 from YouTube. */
export function useChannelVideos() {
  const query = useQuery({
    queryKey: ['videos', 50],
    queryFn: () => apiCall<YouTubeVideo[]>('/api/videos?maxResults=50'),
    enabled: !isDemo,
    staleTime: 5 * 60_000,
  })
  return {
    videos: isDemo ? DEMO_LIBRARY : (query.data ?? []),
    isLoading: !isDemo && query.isLoading,
    error: isDemo ? null : query.error,
    isDemo,
  }
}

interface MyChannel {
  channelId: string
  channelTitle: string
  thumbnailUrl?: string
  subscriberCount?: number
  videoCount?: number
}

/** The signed-in creator's own channel (null when the Google account has none). */
export function useMyChannel() {
  const query = useQuery({
    queryKey: ['my-channel'],
    queryFn: () => apiCall<MyChannel | null>('/api/channel'),
    enabled: !isDemo,
    staleTime: 10 * 60_000,
  })
  return { channel: isDemo ? (DEMO_CHANNEL as MyChannel) : query.data ?? null, isLoading: !isDemo && query.isLoading, error: isDemo ? null : query.error }
}

/** Recent comments on the creator's latest videos. */
export function useInboxComments() {
  const query = useQuery({
    queryKey: ['inbox'],
    queryFn: () => apiCall<{ comments: InboxComment[]; videos: { id: string; title: string }[] }>('/api/comments'),
    enabled: !isDemo,
    staleTime: 2 * 60_000,
  })
  const data = isDemo ? { comments: DEMO_INBOX, videos: DEMO_LIBRARY.map(({ id, title }) => ({ id, title })) } : query.data
  return {
    comments: data?.comments ?? [],
    videos: data?.videos ?? [],
    isLoading: !isDemo && query.isLoading,
    error: isDemo ? null : query.error,
    refetch: query.refetch,
    isDemo,
  }
}

/**
 * The current time, read after mount. Rendering with Date.now() directly
 * breaks prerendering, so pages show age-based numbers once this is set.
 */
export function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
  }, [])
  return now
}

/** State remembered in this browser. Falls back to memory when storage is blocked. */
export function useStoredState<T>(key: string, initial: T): [T, (value: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(initial)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key)
      if (raw !== null) setValue(JSON.parse(raw) as T)
    } catch {
      /* storage unavailable: keep the in-memory value */
    }
  }, [key])
  const update = useCallback((next: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const resolved = typeof next === 'function' ? (next as (prev: T) => T)(prev) : next
      try {
        window.localStorage.setItem(key, JSON.stringify(resolved))
      } catch {
        /* storage unavailable */
      }
      return resolved
    })
  }, [key])
  return [value, update]
}
