/**
 * Small in-memory TTL cache with LRU eviction.
 *
 * Used for per-user YouTube reads: moving between dashboard pages used to call the
 * Data API again each time, which burns the 10,000-unit daily quota. A 60-second cache
 * keeps pages fresh while cutting repeat calls. Concurrent misses for one key share
 * a single in-flight request.
 *
 * Keys that include a user's access token must be hashed first (see `hashKey`).
 */
import { createHash } from 'node:crypto'

interface Entry<T> {
  value: T
  expires: number
}

export class TTLCache<T = unknown> {
  private entries = new Map<string, Entry<T>>()
  private inflight = new Map<string, Promise<T>>()

  constructor(private readonly maxEntries = 500) {}

  get(key: string, now = Date.now()): T | undefined {
    const entry = this.entries.get(key)
    if (!entry) return undefined
    if (entry.expires <= now) {
      this.entries.delete(key)
      return undefined
    }
    // Re-insert to mark as most recently used
    this.entries.delete(key)
    this.entries.set(key, entry)
    return entry.value
  }

  set(key: string, value: T, ttlMs: number, now = Date.now()) {
    this.entries.delete(key)
    this.entries.set(key, { value, expires: now + ttlMs })
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value
      if (oldest === undefined) break
      this.entries.delete(oldest)
    }
  }

  /** Return the cached value, or run `load` once (even under concurrent calls) and cache it. Errors are not cached. */
  async wrap(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
    const hit = this.get(key)
    if (hit !== undefined) return hit
    const pending = this.inflight.get(key)
    if (pending) return pending

    const promise = load()
      .then((value) => {
        this.set(key, value, ttlMs)
        return value
      })
      .finally(() => this.inflight.delete(key))
    this.inflight.set(key, promise)
    return promise
  }

  delete(key: string) {
    this.entries.delete(key)
  }

  clear() {
    this.entries.clear()
    this.inflight.clear()
  }

  get size() {
    return this.entries.size
  }
}

/** One-way hash so access tokens never sit in memory as cache keys. */
export const hashKey = (...parts: string[]) => createHash('sha256').update(parts.join('\u0000')).digest('hex')

/** Cache is off in unit tests so each test controls its own fetch mocks. */
export const cachingEnabled = () => process.env.NODE_ENV !== 'test' || process.env.ENABLE_CACHE_IN_TESTS === 'true'
