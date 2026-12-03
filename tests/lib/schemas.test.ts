import { CommentsQuery, GenerateScriptBody, OptimizeVideoBody, PostReplyBody, RepurposeBody, TitleIdeasBody, VideosQuery } from '@/schemas/api'

describe('API request schemas', () => {
  it('trims strings, applies defaults and drops unknown keys', () => {
    expect(TitleIdeasBody.parse({ topic: '  Docker  ', isAdmin: true })).toEqual({ topic: 'Docker', language: 'english' })
  })

  it('rejects empty or oversized required fields', () => {
    expect(TitleIdeasBody.safeParse({ topic: '   ' }).success).toBe(false)
    expect(TitleIdeasBody.safeParse({ topic: 'x'.repeat(201) }).success).toBe(false)
    expect(TitleIdeasBody.safeParse({ topic: 'ok', language: 'french' }).success).toBe(false)
  })

  it('treats blank optional text as missing', () => {
    expect(TitleIdeasBody.parse({ topic: 't', keyword: '  ' }).keyword).toBeUndefined()
  })

  it('keeps lists of strings bounded and drops non-strings', () => {
    const body = RepurposeBody.parse({ title: 't', questions: ['a', 1, '', 'b', 'c', 'd', 'e', 'f'], keywords: [{ $ne: 1 }] })
    expect(body.questions).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(body.keywords).toEqual([])
    expect(GenerateScriptBody.parse({ title: 't' }).keywords).toEqual([])
  })

  it('needs a title or a video id to optimize', () => {
    expect(OptimizeVideoBody.safeParse({}).success).toBe(false)
    expect(OptimizeVideoBody.safeParse({ videoId: 'dQw4w9WgXcQ' }).success).toBe(true)
    expect(OptimizeVideoBody.safeParse({ videoId: '../../etc' }).success).toBe(false)
  })

  it('validates YouTube ids on replies', () => {
    expect(PostReplyBody.safeParse({ parentId: 'Ugz.abc-123', text: 'Thanks!' }).success).toBe(true)
    expect(PostReplyBody.safeParse({ parentId: 'a b', text: 'x' }).success).toBe(false)
    expect(PostReplyBody.safeParse({ parentId: 'abc', text: 'x'.repeat(10_001) }).success).toBe(false)
  })

  it('clamps numeric query params instead of failing', () => {
    expect(VideosQuery.parse({ maxResults: '999' }).maxResults).toBe(50)
    expect(VideosQuery.parse({ maxResults: '0' }).maxResults).toBe(1)
    expect(VideosQuery.parse({ maxResults: 'abc' }).maxResults).toBe(25)
    expect(VideosQuery.parse({}).maxResults).toBe(25)
    expect(CommentsQuery.parse({ videos: '3' }).videos).toBe(3)
  })
})
