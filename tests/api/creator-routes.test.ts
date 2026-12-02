/**
 * Route tests for the creator tools: comment inbox, reply drafts, posting a
 * reply, title ideas, repurposing and competitor lookups.
 */
jest.mock('@/lib/auth', () => ({ auth: jest.fn() }))
jest.mock('@/services/youtube', () => ({
  ...jest.requireActual('@/services/youtube'),
  replyToComment: jest.fn(async () => ({ id: 'reply-1' })),
  getPublicChannelWithVideos: jest.fn(),
  getMyVideos: jest.fn(async () => [{ id: 'v1', title: 'Live video' }]),
  getMyVideoComments: jest.fn(async () => [{ id: 'c1', videoId: 'v1', text: 'Hi?', authorName: 'A', likeCount: 1, publishedAt: '2026-11-01T00:00:00Z', updatedAt: 'x' }]),
}))

import { NextRequest } from 'next/server'
import { __resetAIProviderForTests } from '@/services/ai'

const { auth } = require('@/lib/auth') as { auth: jest.Mock }
const youtube = require('@/services/youtube') as Record<'replyToComment' | 'getPublicChannelWithVideos', jest.Mock>

const post = (url: string, body?: unknown) =>
  new NextRequest(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? 'not json' : JSON.stringify(body) })

const env = process.env
beforeEach(() => {
  process.env = { ...env, DEMO_MODE: 'true' }
  __resetAIProviderForTests()
  auth.mockReset()
  auth.mockResolvedValue(null)
})
afterAll(() => { process.env = env })

describe('GET /api/comments', () => {
  it('returns the demo inbox in demo mode', async () => {
    const { GET } = await import('@/app/api/comments/route')
    const json = await (await GET(new NextRequest('http://localhost/api/comments'))).json()
    expect(json.success).toBe(true)
    expect(json.data.comments.length).toBeGreaterThan(10)
    expect(json.data.videos[0]).toHaveProperty('title')
  })

  it('requires a session in live mode and returns trimmed comments', async () => {
    process.env.DEMO_MODE = 'false'
    const { GET } = await import('@/app/api/comments/route')
    expect((await GET(new NextRequest('http://localhost/api/comments'))).status).toBe(401)
    auth.mockResolvedValue({ user: { id: 'u' }, accessToken: 'tok' })
    const json = await (await GET(new NextRequest('http://localhost/api/comments?videos=2'))).json()
    expect(json.data.comments).toEqual([{ id: 'c1', videoId: 'v1', text: 'Hi?', authorName: 'A', likeCount: 1, publishedAt: '2026-11-01T00:00:00Z' }])
  })
})

describe('POST /api/comments/replies', () => {
  it('drafts three replies in demo mode without a session', async () => {
    const { POST } = await import('@/app/api/comments/replies/route')
    const json = await (await POST(post('http://localhost/api/comments/replies', { comment: 'Can you make a video on Docker?', authorName: 'Sam' }))).json()
    expect(json.success).toBe(true)
    expect(json.data.replies).toHaveLength(3)
  })

  it('rejects a missing comment or bad JSON, and live mode without a session', async () => {
    const { POST } = await import('@/app/api/comments/replies/route')
    expect((await POST(post('http://localhost/api/comments/replies', {}))).status).toBe(400)
    expect((await POST(post('http://localhost/api/comments/replies'))).status).toBe(400)
    process.env.DEMO_MODE = 'false'
    expect((await POST(post('http://localhost/api/comments/replies', { comment: 'hi' }))).status).toBe(401)
  })
})

describe('POST /api/comments/reply', () => {
  it('is turned off in demo mode', async () => {
    const { POST } = await import('@/app/api/comments/reply/route')
    expect((await POST(post('http://localhost/api/comments/reply', { parentId: 'c1', text: 'Thanks' }))).status).toBe(400)
  })

  it('posts the reply as the signed-in channel in live mode', async () => {
    process.env.DEMO_MODE = 'false'
    auth.mockResolvedValue({ user: { id: 'u' }, accessToken: 'tok' })
    const { POST } = await import('@/app/api/comments/reply/route')
    expect((await POST(post('http://localhost/api/comments/reply', { parentId: 'c1' }))).status).toBe(400)
    const json = await (await POST(post('http://localhost/api/comments/reply', { parentId: 'c1', text: 'Thanks!' }))).json()
    expect(json).toEqual({ success: true, data: { id: 'reply-1' } })
    expect(youtube.replyToComment).toHaveBeenCalledWith('tok', 'c1', 'Thanks!')
  })

  it('asks to sign in again when the YouTube token expired', async () => {
    process.env.DEMO_MODE = 'false'
    auth.mockResolvedValue({ user: { id: 'u' }, error: 'RefreshTokenError' })
    const { POST } = await import('@/app/api/comments/reply/route')
    expect((await POST(post('http://localhost/api/comments/reply', { parentId: 'c1', text: 'x' }))).status).toBe(401)
  })
})

describe('POST /api/ai/titles', () => {
  it('returns 10 titles in demo mode', async () => {
    const { POST } = await import('@/app/api/ai/titles/route')
    const json = await (await POST(post('http://localhost/api/ai/titles', { topic: 'react hooks', keyword: 'useEffect' }))).json()
    expect(json.data.titles).toHaveLength(10)
  })

  it('validates topic and language', async () => {
    const { POST } = await import('@/app/api/ai/titles/route')
    expect((await POST(post('http://localhost/api/ai/titles', { topic: ' ' }))).status).toBe(400)
    expect((await POST(post('http://localhost/api/ai/titles', { topic: 'x', language: 'french' }))).status).toBe(400)
  })
})

describe('POST /api/ai/repurpose', () => {
  it('returns shorts and posts in demo mode', async () => {
    const { POST } = await import('@/app/api/ai/repurpose/route')
    const json = await (await POST(post('http://localhost/api/ai/repurpose', { title: 'Build a REST API', questions: ['How do I deploy it?', 42] }))).json()
    expect(json.data.shorts).toHaveLength(3)
    expect(json.data.shorts[1].hook).toBe('How do I deploy it?')
    expect(json.data).toHaveProperty('communityPost.pollOptions')
  })

  it('requires a title', async () => {
    const { POST } = await import('@/app/api/ai/repurpose/route')
    expect((await POST(post('http://localhost/api/ai/repurpose', {}))).status).toBe(400)
  })
})

describe('GET /api/competitors', () => {
  const get = async (channel: string) => {
    const { GET } = await import('@/app/api/competitors/route')
    return GET(new NextRequest(`http://localhost/api/competitors?channel=${encodeURIComponent(channel)}`))
  }

  it('finds demo channels and rejects unknown or invalid input', async () => {
    const json = await (await get('@codecraft')).json()
    expect(json.data.channelTitle).toBe('CodeCraft')
    expect((await get('@someoneelse')).status).toBe(404)
    expect((await get('!!')).status).toBe(400)
  })

  it('looks up any public channel in live mode', async () => {
    process.env.DEMO_MODE = 'false'
    expect((await get('@fireship')).status).toBe(401)
    auth.mockResolvedValue({ user: { id: 'u' }, accessToken: 'tok' })
    youtube.getPublicChannelWithVideos.mockResolvedValueOnce({
      channel: { channelId: 'UC1', channelTitle: 'Fireship', channelDescription: '', thumbnailUrl: '', subscriberCount: 3, videoCount: 1 },
      handle: '@fireship',
      videos: [],
    })
    const json = await (await get('https://www.youtube.com/@fireship')).json()
    expect(json.data).toMatchObject({ channelId: 'UC1', handle: '@fireship', subscriberCount: 3 })
    expect(youtube.getPublicChannelWithVideos).toHaveBeenCalledWith({ kind: 'handle', value: '@fireship' }, 'tok', 20)
    youtube.getPublicChannelWithVideos.mockResolvedValueOnce(null)
    expect((await get('@nobody123')).status).toBe(404)
  })
})
