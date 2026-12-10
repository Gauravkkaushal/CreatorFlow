import { MemoryStore, checkRateLimit, clientIdentity, RATE_LIMITS, __resetRateLimitsForTests } from '@/lib/rate-limit'

describe('MemoryStore sliding window', () => {
  const rule = { limit: 3, windowMs: 1000 }

  it('allows up to the limit, then blocks with a retry time', () => {
    const store = new MemoryStore()
    expect(store.hit('k', 0, rule)).toMatchObject({ allowed: true, remaining: 2 })
    expect(store.hit('k', 100, rule)).toMatchObject({ allowed: true, remaining: 1 })
    expect(store.hit('k', 200, rule)).toMatchObject({ allowed: true, remaining: 0 })
    const blocked = store.hit('k', 300, rule)
    expect(blocked).toMatchObject({ allowed: false, remaining: 0 })
    // The oldest hit (t=0) leaves the window at t=1000, 700 ms after t=300
    expect(blocked.retryAfter).toBe(1)
  })

  it('slides: old hits stop counting once they leave the window', () => {
    const store = new MemoryStore()
    for (const t of [0, 10, 20]) store.hit('k', t, rule)
    expect(store.hit('k', 500, rule).allowed).toBe(false)
    expect(store.hit('k', 1001, rule).allowed).toBe(true)
  })

  it('counts keys separately', () => {
    const store = new MemoryStore()
    for (const t of [0, 1, 2]) store.hit('a', t, rule)
    expect(store.hit('a', 3, rule).allowed).toBe(false)
    expect(store.hit('b', 3, rule).allowed).toBe(true)
  })

  it('cleanup triggered by a short-window key keeps the history of a long-window key', () => {
    const store = new MemoryStore()
    const long = { limit: 1, windowMs: 600_000 }
    store.hit('sync', 100_000, long)
    store.hit('ai', 200_000, rule) // runs the sweep
    expect(store.hit('sync', 200_001, long).allowed).toBe(false)
  })

  it('a blocked request does not extend the block', () => {
    const store = new MemoryStore()
    for (const t of [0, 1, 2]) store.hit('k', t, rule)
    for (let t = 100; t < 1000; t += 100) store.hit('k', t, rule)
    expect(store.hit('k', 1001, rule).allowed).toBe(true)
  })
})

describe('checkRateLimit', () => {
  beforeEach(() => __resetRateLimitsForTests())

  it('applies the bucket limit per identity', () => {
    const { limit } = RATE_LIMITS.sync
    for (let i = 0; i < limit; i++) expect(checkRateLimit('sync', 'user:1', 1000 + i).allowed).toBe(true)
    expect(checkRateLimit('sync', 'user:1', 2000).allowed).toBe(false)
    expect(checkRateLimit('sync', 'user:2', 2000).allowed).toBe(true)
    // Buckets are independent
    expect(checkRateLimit('ai', 'user:1', 2000).allowed).toBe(true)
  })
})

describe('clientIdentity', () => {
  it('prefers the user id, then the first forwarded IP', () => {
    const req = new Request('http://x', { headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' } })
    expect(clientIdentity(req, 'u1')).toBe('user:u1')
    expect(clientIdentity(req)).toBe('ip:1.2.3.4')
    expect(clientIdentity(new Request('http://x', { headers: { 'x-real-ip': '5.6.7.8' } }))).toBe('ip:5.6.7.8')
    expect(clientIdentity(new Request('http://x'))).toBe('ip:unknown')
  })
})
