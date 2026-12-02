import { scoreTitle, truncateTitle } from '@/lib/title-score'
import { diagnoseChannel, durationMinutes, median, outlierScore, verdictFor } from '@/lib/video-doctor'
import { buildInbox, findSuperfans, matchesFilter, tagComment, commentUrl } from '@/lib/comments'
import { checkHook, countWords, draftSections, formatClock, speakingSeconds } from '@/lib/script'
import { parseChannelInput, rankByOutlier } from '@/lib/competitors'
import { subjectOf, templateRepurpose, templateReplies, templateTitles, topicOf, PLATFORM_LIMITS } from '@/lib/creator-templates'
import type { YouTubeVideo } from '@/types'

const video = (id: string, viewCount: number, extra: Partial<YouTubeVideo> = {}): YouTubeVideo => ({
  id, title: `Video ${id}: How Caching Works (2026)`, description: '', thumbnailUrl: '', privacyStatus: 'public',
  publishedAt: '2026-10-06T10:00:00Z', viewCount, likeCount: viewCount * 0.04, commentCount: viewCount * 0.005, duration: 'PT12M', ...extra,
})

describe('scoreTitle', () => {
  it('rewards a clear, specific title with the keyword early', () => {
    const { score, checks } = scoreTitle('JWT Authentication in Node.js: 5 Mistakes to Avoid', 'jwt authentication')
    expect(score).toBeGreaterThanOrEqual(85)
    expect(checks.find((c) => c.id === 'keyword')?.status).toBe('good')
  })

  it('flags shouting, punctuation spam and a missing keyword', () => {
    const { score, checks } = scoreTitle('YOU WONT BELIEVE THIS!!!', 'react')
    expect(score).toBeLessThan(50)
    expect(checks.find((c) => c.id === 'caps')?.status).toBe('bad')
    expect(checks.find((c) => c.id === 'punctuation')?.status).toBe('bad')
    expect(checks.find((c) => c.id === 'keyword')?.status).toBe('bad')
  })

  it('scores an empty title 0 and penalises very long ones', () => {
    expect(scoreTitle('').score).toBe(0)
    expect(scoreTitle('a'.repeat(5) + ' word'.repeat(20)).checks.find((c) => c.id === 'length')?.status).toBe('bad')
  })

  it('truncates on a word boundary with an ellipsis', () => {
    expect(truncateTitle('short', 55)).toBe('short')
    const cut = truncateTitle('The complete guide to building REST APIs with Node.js and Express in 2026', 55)
    expect(cut.endsWith('…')).toBe(true)
    expect(cut.length).toBeLessThanOrEqual(56)
  })
})

describe('video doctor', () => {
  it('computes medians, outlier scores and durations', () => {
    expect(median([])).toBe(0)
    expect(median([3, 1, 2])).toBe(2)
    expect(median([1, 2, 3, 4])).toBe(2.5)
    expect(outlierScore(3000, 1000)).toBe(3)
    expect(outlierScore(10, 0)).toBe(0)
    expect(durationMinutes('PT1H2M30S')).toBeCloseTo(62.5)
    expect(durationMinutes(undefined)).toBe(0)
  })

  it('maps outlier scores to verdicts and holds back new videos', () => {
    expect(verdictFor(2.4, 30)).toBe('outlier')
    expect(verdictFor(1.3, 30)).toBe('above')
    expect(verdictFor(1, 30)).toBe('normal')
    expect(verdictFor(0.5, 30)).toBe('below')
    expect(verdictFor(5, 1)).toBe('new')
  })

  it('ranks videos and explains the difference with evidence', () => {
    const now = Date.parse('2026-12-01T00:00:00Z')
    const report = diagnoseChannel([
      video('a', 10000), video('b', 12000), video('c', 11000),
      video('hit', 40000, { commentCount: 900, publishedAt: '2026-10-10T10:00:00Z' }),
      video('d', 9000, { publishedAt: '2026-10-17T10:00:00Z' }),
      video('miss', 3000, { title: 'stuff', duration: 'PT45M' }),
      video('private', 999999, { privacyStatus: 'private' }),
    ], now)
    expect(report.items.map((i) => i.video.id)).not.toContain('private')
    expect(report.items[0].video.id).toBe('hit')
    expect(report.items[0].verdict).toBe('outlier')
    expect(report.items[0].findings.some((f) => f.tone === 'positive' && /comments per 1,000/.test(f.evidence))).toBe(true)
    const miss = report.items.find((i) => i.video.id === 'miss')!
    expect(miss.verdict).toBe('below')
    expect(miss.findings.some((f) => /Title scores/.test(f.title))).toBe(true)
    expect(miss.findings.some((f) => /Longer than your usual/.test(f.title))).toBe(true)
    expect(report.bestWeekday).toMatchObject({ day: 'Saturday', videos: 2 })
  })

  it('does not name a best day when every video went out on the same day', () => {
    const report = diagnoseChannel([video('a', 1), video('b', 2), video('c', 3)], Date.parse('2026-12-01T00:00:00Z'))
    expect(report.bestWeekday).toBeNull()
  })
})

describe('comment inbox', () => {
  it('tags questions, requests, sentiment and spam, including Hinglish', () => {
    expect(tagComment('How do I refresh a JWT?')).toMatchObject({ question: true, spam: false })
    expect(tagComment('Please make a video on Docker').request).toBe(true)
    expect(tagComment('Bhai Next.js auth pe video bana sakte ho').request).toBe(true)
    expect(tagComment('Audio is too low after 12:30').sentiment).toBe('negative')
    expect(tagComment('Love it, but the code does not work, getting an error').sentiment).toBe('negative')
    expect(tagComment('Thanks, super helpful').sentiment).toBe('positive')
    expect(tagComment('Master TypeScript in a week').sentiment).toBe('neutral')
    expect(tagComment('Server components are confusing. Can you do a tutorial?').sentiment).toBe('neutral')
    const spam = tagComment('Make money fast, DM me on telegram')
    expect(spam).toMatchObject({ spam: true, question: false, request: false })
  })

  it('finds repeat commenters and sorts by reply priority', () => {
    const comments = [
      { id: '1', videoId: 'v', authorName: 'Ana', text: 'Great video', likeCount: 1, publishedAt: '' },
      { id: '2', videoId: 'v', authorName: 'Ana', text: 'Can you cover caching?', likeCount: 2, publishedAt: '' },
      { id: '3', videoId: 'v', authorName: 'Bo', text: 'check my channel www.spam.example', likeCount: 0, publishedAt: '' },
      { id: '4', videoId: 'v', authorName: 'Cy', text: 'nice', likeCount: 40, publishedAt: '' },
    ]
    expect(findSuperfans(comments)).toEqual([{ name: 'Ana', comments: 2, likes: 3 }])
    const inbox = buildInbox(comments)
    expect(inbox[0].id).toBe('2')
    expect(inbox[inbox.length - 1].id).toBe('3')
    expect(inbox.filter((i) => matchesFilter(i, 'all')).map((i) => i.id)).not.toContain('3')
    expect(inbox.filter((i) => matchesFilter(i, 'spam')).map((i) => i.id)).toEqual(['3'])
    expect(inbox.filter((i) => matchesFilter(i, 'superfans'))).toHaveLength(2)
    expect(commentUrl('abc', 'x y')).toBe('https://www.youtube.com/watch?v=abc&lc=x%20y')
  })
})

describe('script helpers', () => {
  it('counts words and spoken time', () => {
    expect(countWords('  ')).toBe(0)
    expect(countWords('one two\nthree')).toBe(3)
    expect(speakingSeconds(150, 150)).toBe(60)
    expect(speakingSeconds(10, 0)).toBe(0)
    expect(formatClock(95)).toBe('1:35')
    expect(formatClock(3725)).toBe('1:02:05')
  })

  it('checks the hook for length, greetings and the viewer', () => {
    const slow = checkHook('Hey guys welcome back to the channel')
    expect(slow[1].ok).toBe(false)
    expect(slow[2].ok).toBe(false)
    const good = checkHook('By the end of this video you will ship a working login.')
    expect(good.every((c) => c.ok)).toBe(true)
    expect(checkHook('word '.repeat(80))[0].ok).toBe(false)
  })

  it('drafts sections from an outline, skipping the intro line', () => {
    const sections = draftSections({ title: 'JWT Auth (2026)', outline: ['Introduction: why', 'Tokens: what they are', 'Refresh'] })
    expect(sections.map((s) => s.label)).toEqual(['Hook', 'Tokens', 'Refresh', 'Call to action'])
    expect(sections[0].text).toContain('JWT Auth')
  })
})

describe('competitor helpers', () => {
  it('parses handles, links and channel IDs', () => {
    expect(parseChannelInput('@fireship')).toEqual({ kind: 'handle', value: '@fireship' })
    expect(parseChannelInput('fireship')).toEqual({ kind: 'handle', value: '@fireship' })
    expect(parseChannelInput('https://www.youtube.com/@Fireship/videos')).toEqual({ kind: 'handle', value: '@Fireship' })
    expect(parseChannelInput('https://youtube.com/channel/UCsBjURrPoezykLs9EqgamOA')).toEqual({ kind: 'id', value: 'UCsBjURrPoezykLs9EqgamOA' })
    expect(parseChannelInput('')).toBeNull()
    expect(parseChannelInput('not a channel!')).toBeNull()
  })

  it('ranks videos against the channel median', () => {
    const { median: base, ranked } = rankByOutlier([video('a', 100), video('b', 300), video('c', 200)])
    expect(base).toBe(200)
    expect(ranked[0]).toMatchObject({ outlier: 1.5 })
  })
})

describe('demo templates', () => {
  it('makes 10 distinct titles that mention the topic', () => {
    const titles = templateTitles('jwt authentication', '', 2026)
    expect(new Set(titles).size).toBe(10)
    expect(titles[0]).toBe('Jwt Authentication: The Complete Guide (2026)')
    expect(templateTitles('JWT auth in Node.js', 'jwt')[2]).toBe('7 JWT Mistakes Beginners Make')
  })

  it('repurposes within platform limits', () => {
    const out = templateRepurpose({ title: 'Build a REST API with Node.js and Express', keywords: ['node', 'express', 'api'] })
    expect(out.shorts).toHaveLength(3)
    expect(out.xPost.length).toBeLessThanOrEqual(PLATFORM_LIMITS.x)
    expect(out.instagramCaption).toContain('#node')
    expect(out.shorts[0].hook).toBe('Most people get REST API with Node.js and Express wrong. Here is the fix.')
    expect(subjectOf('How to Deploy Next.js (2026)')).toBe('Deploy Next.js')
    expect(topicOf('React 19 Features (2026)')).toBe('React 19 Features')
  })

  it('fits reply drafts to the kind of comment', () => {
    expect(templateReplies('Audio is too low', 'Nina Patel')[0]).toMatch(/^Nina, thanks for flagging/)
    expect(templateReplies('Please make a video on Docker')[0]).toMatch(/on my list/)
    expect(templateReplies('How does this work?')[0]).toMatch(/good question/i)
    expect(templateReplies('nice')).toHaveLength(3)
  })
})
