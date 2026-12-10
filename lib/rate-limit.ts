/**
 * Sliding-window rate limiter.
 *
 * Protects the Gemini key and the YouTube quota: without it any signed-in user (or any visitor,
 * in demo mode) could loop an AI route and burn through the daily budget.
 *
 * The store is in memory, which is exact for a single Node process (`next start`, one Docker
 * container). With several instances each one counts separately, so the effective limit is
 * `limit × instances`; swap `MemoryStore` for a Redis/Upstash store behind the same interface.
 */

export interface RateLimitRule {
  /** Requests allowed per window */
  limit: number
  /** Window length in milliseconds */
  windowMs: number
}

export interface RateLimitResult {
  allowed: boolean
  limit: number
  remaining: number
  /** Seconds until the next request is allowed (0 when allowed) */
  retryAfter: number
}

export interface RateLimitStore {
  /** Timestamps of hits inside the window, after recording `now` if allowed */
  hit(key: string, now: number, rule: RateLimitRule): RateLimitResult
  reset(): void
}

export class MemoryStore implements RateLimitStore {
  private hits = new Map<string, { times: number[]; windowMs: number }>()
  private lastSweep = 0

  hit(key: string, now: number, rule: RateLimitRule): RateLimitResult {
    this.sweep(now)
    const windowStart = now - rule.windowMs
    const recent = (this.hits.get(key)?.times ?? []).filter((t) => t > windowStart)

    if (recent.length >= rule.limit) {
      this.hits.set(key, { times: recent, windowMs: rule.windowMs })
      const retryAfter = Math.max(1, Math.ceil((recent[0] + rule.windowMs - now) / 1000))
      return { allowed: false, limit: rule.limit, remaining: 0, retryAfter }
    }

    recent.push(now)
    this.hits.set(key, { times: recent, windowMs: rule.windowMs })
    return { allowed: true, limit: rule.limit, remaining: rule.limit - recent.length, retryAfter: 0 }
  }

  reset() {
    this.hits.clear()
  }

  /** Drop idle keys so the map cannot grow without bound */
  private sweep(now: number) {
    if (now - this.lastSweep < 60_000) return
    this.lastSweep = now
    for (const [key, { times, windowMs }] of this.hits) {
      if (!times.length || times[times.length - 1] <= now - windowMs) this.hits.delete(key)
    }
  }
}

/** Limits per feature. AI calls cost money; channel sync costs YouTube quota and a large AI call. */
export const RATE_LIMITS = {
  ai: { limit: 20, windowMs: 60_000 },
  sync: { limit: 3, windowMs: 10 * 60_000 },
  youtubeWrite: { limit: 30, windowMs: 60 * 60_000 },
  read: { limit: 120, windowMs: 60_000 },
} satisfies Record<string, RateLimitRule>

export type RateLimitBucket = keyof typeof RATE_LIMITS

const store: RateLimitStore = new MemoryStore()

export function checkRateLimit(bucket: RateLimitBucket, identity: string, now = Date.now()): RateLimitResult {
  return store.hit(`${bucket}:${identity}`, now, RATE_LIMITS[bucket])
}

/** Who to count a request against: the signed-in user, otherwise the client IP. */
export function clientIdentity(request: Request, userId?: string | null): string {
  if (userId) return `user:${userId}`
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return `ip:${forwarded || request.headers.get('x-real-ip') || 'unknown'}`
}

export function __resetRateLimitsForTests() {
  store.reset()
}
