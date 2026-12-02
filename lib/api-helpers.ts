import { NextResponse } from 'next/server'
import type { ApiResponse } from '@/types'

export const fail = (error: string, status: number) => NextResponse.json<ApiResponse>({ success: false, error }, { status })
export const ok = <T,>(data: T) => NextResponse.json<ApiResponse<T>>({ success: true, data })

/** Logs the error and turns it into a JSON 500 with a readable message. */
export function serverError(route: string, err: unknown) {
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
