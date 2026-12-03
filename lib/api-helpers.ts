import { NextResponse } from 'next/server'
import type { ApiResponse } from '@/types'

export const fail = (error: string, status: number) => NextResponse.json<ApiResponse>({ success: false, error }, { status })
export const ok = <T,>(data: T) => NextResponse.json<ApiResponse<T>>({ success: true, data })

/**
 * Logs the error and turns it into a JSON error with a readable message.
 * YouTube API failures keep their own status (401 expired, 403 missing permission, 429 quota)
 * so the page can tell the creator what to do.
 */
export function serverError(route: string, err: unknown) {
  if (err instanceof Error && err.name === 'YouTubeApiError') {
    const yt = err as Error & { status: number; reason: string; detail?: string }
    console.warn(`[${route}] YouTube ${yt.status} ${yt.reason}: ${yt.detail ?? yt.message}`)
    return fail(yt.message, yt.status)
  }
  console.error(`[${route}]`, err)
  return fail(err instanceof Error ? err.message : 'Internal server error', 500)
}

/** Reads a JSON body, or null when it is missing or not JSON. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json()
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export const str = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '')
