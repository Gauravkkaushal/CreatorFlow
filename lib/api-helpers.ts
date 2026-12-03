import { NextResponse } from 'next/server'
import type { z } from 'zod'
import type { ApiResponse } from '@/types'
import { isPublicError } from '@/lib/errors'
import { logger, newRequestId } from '@/lib/logger'
import { checkRateLimit, clientIdentity, type RateLimitBucket } from '@/lib/rate-limit'

export const fail = (error: string, status: number, headers?: HeadersInit) =>
  NextResponse.json<ApiResponse>({ success: false, error }, { status, headers })
export const ok = <T,>(data: T, init?: { status?: number; message?: string }) =>
  NextResponse.json<ApiResponse<T>>({ success: true, data, ...(init?.message && { message: init.message }) }, { status: init?.status })

/**
 * Turns a thrown error into a JSON response without leaking internals.
 *
 * - YouTube API errors keep their status (401 expired, 403 missing permission, 429 quota)
 *   and their curated message, so the page can tell the creator what to do.
 * - `PublicError`s carry a message written for the user.
 * - Anything else is logged in full and the client gets a generic message with a request id.
 */
export function serverError(route: string, err: unknown) {
  const requestId = newRequestId()
  const log = logger.child({ route, requestId })

  if (err instanceof Error && err.name === 'YouTubeApiError') {
    const yt = err as Error & { status: number; reason: string; detail?: string }
    log.warn('youtube api error', { status: yt.status, reason: yt.reason, detail: yt.detail ?? yt.message })
    return fail(yt.message, yt.status, { 'x-request-id': requestId })
  }
  if (isPublicError(err)) {
    log.warn('request failed', { status: err.status, code: err.code, message: err.message })
    return fail(err.message, err.status, { 'x-request-id': requestId })
  }

  log.error('unhandled error', { err })
  return fail(`Something went wrong on our side. Please try again (ref ${requestId}).`, 500, { 'x-request-id': requestId })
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

/** Human-readable first validation problem, e.g. "topic: Required". */
export function describeIssue(error: z.ZodError): string {
  const issue = error.issues[0]
  if (!issue) return 'Invalid request'
  const path = issue.path.join('.')
  if (!path) return issue.message
  // "topic is required" reads better than "topic: is required"
  return /^is\b/.test(issue.message) ? `${path} ${issue.message}` : `${path}: ${issue.message}`
}

export type Parsed<T> = { data: T; error: null } | { data: null; error: NextResponse }

/** Validate a JSON body against a Zod schema. Unknown keys are stripped by the schema. */
export async function parseBody<S extends z.ZodType>(request: Request, schema: S): Promise<Parsed<z.output<S>>> {
  const body = await readJson(request)
  const result = schema.safeParse(body ?? {})
  if (!result.success) return { data: null, error: fail(describeIssue(result.error), 400) }
  return { data: result.data, error: null }
}

/** Validate URL search params against a Zod schema (use z.coerce for numbers). */
export function parseQuery<S extends z.ZodType>(request: Request, schema: S): Parsed<z.output<S>> {
  const params = Object.fromEntries(new URL(request.url).searchParams)
  const result = schema.safeParse(params)
  if (!result.success) return { data: null, error: fail(describeIssue(result.error), 400) }
  return { data: result.data, error: null }
}

/** Returns a 429 response when the caller is over the limit for this bucket, otherwise null. */
export function rateLimit(request: Request, bucket: RateLimitBucket, userId?: string | null): NextResponse | null {
  const result = checkRateLimit(bucket, clientIdentity(request, userId))
  if (result.allowed) return null
  logger.warn('rate limited', { bucket, identity: userId ? 'user' : 'ip', retryAfter: result.retryAfter })
  return fail(`Too many requests. Try again in ${result.retryAfter} seconds.`, 429, {
    'Retry-After': String(result.retryAfter),
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': '0',
  })
}
