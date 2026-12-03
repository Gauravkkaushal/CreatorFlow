import { TTLCache, hashKey } from '@/lib/cache'

describe('TTLCache', () => {
  it('returns values until they expire', () => {
    const cache = new TTLCache<number>()
    cache.set('a', 1, 100, 0)
    expect(cache.get('a', 50)).toBe(1)
    expect(cache.get('a', 100)).toBeUndefined()
    expect(cache.size).toBe(0)
  })

  it('evicts the least recently used entry past the size limit', () => {
    const cache = new TTLCache<number>(2)
    cache.set('a', 1, 1000, 0)
    cache.set('b', 2, 1000, 0)
    cache.get('a', 1) // a is now most recent
    cache.set('c', 3, 1000, 2)
    expect(cache.get('b', 3)).toBeUndefined()
    expect(cache.get('a', 3)).toBe(1)
    expect(cache.get('c', 3)).toBe(3)
  })

  it('wrap() loads once for concurrent callers and caches the value', async () => {
    const cache = new TTLCache<string>()
    const load = jest.fn(async () => 'value')
    const [x, y] = await Promise.all([cache.wrap('k', 1000, load), cache.wrap('k', 1000, load)])
    expect([x, y]).toEqual(['value', 'value'])
    await cache.wrap('k', 1000, load)
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('wrap() does not cache failures', async () => {
    const cache = new TTLCache<string>()
    const load = jest.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('ok')
    await expect(cache.wrap('k', 1000, load)).rejects.toThrow('boom')
    await expect(cache.wrap('k', 1000, load)).resolves.toBe('ok')
  })
})

describe('hashKey', () => {
  it('is stable, hides its input and separates parts', () => {
    expect(hashKey('token', 'url')).toBe(hashKey('token', 'url'))
    expect(hashKey('token', 'url')).not.toContain('token')
    expect(hashKey('ab', 'c')).not.toBe(hashKey('a', 'bc'))
  })
})
