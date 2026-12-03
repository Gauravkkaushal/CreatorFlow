/**
 * Cross-cutting API behaviour: rate limits on paid routes, input validation,
 * no internal error leakage, and the public health check.
 */
jest.mock('@/lib/auth', () => ({ auth: jest.fn() }))

import { NextRequest } from 'next/server'
import { __resetAIProviderForTests } from '@/services/ai'
import { __resetRateLimitsForTests, RATE_LIMITS } from '@/lib/rate-limit'

const { auth } = require('@/lib/auth') as { auth: jest.Mock }

const post = (url: string, body: unknown, ip = '9.9.9.9') =>
  new NextRequest(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body) })

const env = process.env
beforeEach(() => {
  process.env = { ...env, DEMO_MODE: 'true' }
  __resetAIProviderForTests()
  __resetRateLimitsForTests()
  auth.mockReset()
  auth.mockResolvedValue(null)
})
afterAll(() => {
  process.env = env
})

describe('AI rate limiting', () => {
  it('limits anonymous demo visitors per IP', async () => {
    const { POST } = await import('@/app/api/ai/titles/route')
    for (let i = 0; i < RATE_LIMITS.ai.limit; i++) {
      expect((await POST(post('http://localhost/api/ai/titles', { topic: 'Docker' }))).status).toBe(200)
    }
    const blocked = await POST(post('http://localhost/api/ai/titles', { topic: 'Docker' }))
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('Retry-After')).toBeTruthy()
    // Another visitor is unaffected
    expect((await POST(post('http://localhost/api/ai/titles', { topic: 'Docker' }, '8.8.8.8'))).status).toBe(200)
  }, 30_000)

  it('limits signed-in users per account, across IPs', async () => {
    auth.mockResolvedValue({ user: { id: 'u1' } })
    const { POST } = await import('@/app/api/comments/replies/route')
    for (let i = 0; i < RATE_LIMITS.ai.limit; i++) {
      await POST(post('http://localhost/api/comments/replies', { comment: 'hi' }, `1.1.1.${i}`))
    }
    expect((await POST(post('http://localhost/api/comments/replies', { comment: 'hi' }, '2.2.2.2'))).status).toBe(429)
  }, 30_000)
})

describe('validation', () => {
  it('rejects bad input with a field-specific 400', async () => {
    const { POST } = await import('@/app/api/ai/generate-script/route')
    const res = await POST(post('http://localhost/api/ai/generate-script', { title: 'x', language: 'klingon' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/^language:/)
  })

  it('optimize needs a session and a title or video id', async () => {
    const { POST } = await import('@/app/api/videos/optimize/route')
    expect((await POST(post('http://localhost/api/videos/optimize', { title: 'x' }))).status).toBe(401)
    auth.mockResolvedValue({ user: { id: 'u1' } })
    expect((await POST(post('http://localhost/api/videos/optimize', {}))).status).toBe(400)
    const ok = await POST(post('http://localhost/api/videos/optimize', { title: 'Docker for beginners' }))
    expect(ok.status).toBe(200)
    expect((await ok.json()).data.titles.length).toBeGreaterThan(0)
  })
})

describe('error handling', () => {
  it('maps a missing Gemini key to a clear 503, not a stack trace', async () => {
    process.env.DEMO_MODE = 'false'
    delete process.env.GEMINI_API_KEY
    auth.mockResolvedValue({ user: { id: 'u1' } })
    const { POST } = await import('@/app/api/ai/titles/route')
    const res = await POST(post('http://localhost/api/ai/titles', { topic: 'Docker' }))
    expect(res.status).toBe(503)
    expect((await res.json()).error).toMatch(/GEMINI_API_KEY is not set/)
  })
})

describe('GET /api/health', () => {
  it('reports ok without a database configured', async () => {
    delete process.env.MONGODB_URI
    const { GET } = await import('@/app/api/health/route')
    const res = await GET(new Request('http://localhost/api/health'))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json).toMatchObject({ status: 'ok', demoMode: true, checks: { database: 'not_configured', ai: 'ok' } })
    expect(JSON.stringify(json)).not.toMatch(/mongodb|secret|key=/i)
  })
})
