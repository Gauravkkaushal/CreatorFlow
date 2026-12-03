import { z } from 'zod'
import { describeIssue, parseBody, parseQuery, rateLimit, serverError } from '@/lib/api-helpers'
import { PublicError } from '@/lib/errors'
import { redact } from '@/lib/logger'
import { __resetRateLimitsForTests, RATE_LIMITS } from '@/lib/rate-limit'
import { YouTubeApiError } from '@/services/youtube'

describe('serverError', () => {
  it('never sends an internal error message to the client', async () => {
    const res = serverError('GET /x', new Error('connect ECONNREFUSED mongo:27017 password=hunter2'))
    expect(res.status).toBe(500)
    const json = await res.json()
    expect(json.error).not.toMatch(/ECONNREFUSED|hunter2|mongo/)
    expect(json.error).toMatch(/ref [\w-]{8}/)
    expect(res.headers.get('x-request-id')).toHaveLength(8)
  })

  it('passes through messages written for the user', async () => {
    const res = serverError('GET /x', new PublicError('The AI service is busy', 429))
    expect(res.status).toBe(429)
    expect((await res.json()).error).toBe('The AI service is busy')
  })

  it('keeps YouTube error status and message', async () => {
    const res = serverError('GET /x', new YouTubeApiError('Quota used up', 429, 'quotaExceeded'))
    expect(res.status).toBe(429)
    expect((await res.json()).error).toBe('Quota used up')
  })
})

describe('parseBody / parseQuery', () => {
  const Body = z.object({ name: z.string().min(1) })

  it('returns parsed data', async () => {
    const req = new Request('http://x', { method: 'POST', body: JSON.stringify({ name: 'a', extra: 1 }) })
    const { data, error } = await parseBody(req, Body)
    expect(error).toBeNull()
    expect(data).toEqual({ name: 'a' })
  })

  it('returns a 400 naming the bad field, also for invalid JSON', async () => {
    const bad = await parseBody(new Request('http://x', { method: 'POST', body: '{nope' }), Body)
    expect(bad.error?.status).toBe(400)
    expect((await bad.error!.json()).error).toMatch(/^name:/)
  })

  it('reads query params', () => {
    const { data } = parseQuery(new Request('http://x?name=b'), Body)
    expect(data).toEqual({ name: 'b' })
  })

  it('describeIssue falls back to the message for root issues', () => {
    const result = z.string().safeParse(1)
    expect(result.success).toBe(false)
    if (!result.success) expect(describeIssue(result.error)).toMatch(/string/i)
  })
})

describe('rateLimit', () => {
  beforeEach(() => __resetRateLimitsForTests())

  it('returns a 429 with Retry-After once the bucket is used up', async () => {
    const req = new Request('http://x')
    for (let i = 0; i < RATE_LIMITS.sync.limit; i++) expect(rateLimit(req, 'sync', 'u1')).toBeNull()
    const res = rateLimit(req, 'sync', 'u1')
    expect(res?.status).toBe(429)
    expect(Number(res?.headers.get('Retry-After'))).toBeGreaterThan(0)
    expect((await res!.json()).error).toMatch(/Too many requests/)
  })
})

describe('logger redaction', () => {
  it('redacts credential-looking keys', () => {
    expect(redact({ accessToken: 'abc', apiKey: 'k', Authorization: 'Bearer x', route: '/a' })).toEqual({
      accessToken: '[redacted]',
      apiKey: '[redacted]',
      Authorization: '[redacted]',
      route: '/a',
    })
  })
})
