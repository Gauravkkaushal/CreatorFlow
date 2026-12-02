/**
 * Comment inbox logic: tags each comment (question, request, sentiment, spam)
 * with simple, visible rules and finds the viewers who keep coming back.
 */

export interface InboxComment {
  id: string
  videoId: string
  text: string
  authorName: string
  likeCount: number
  publishedAt: string
}

export type Sentiment = 'positive' | 'negative' | 'neutral'

export interface CommentTags {
  question: boolean
  request: boolean
  sentiment: Sentiment
  spam: boolean
}

export interface InboxItem extends InboxComment {
  tags: CommentTags
  superfan: boolean
  /** Higher first: questions and requests with likes need a reply soonest. */
  priority: number
}

export type InboxFilter = 'all' | 'questions' | 'requests' | 'negative' | 'superfans' | 'spam'

const QUESTION_START = /^(how|what|why|when|where|which|who|can|could|should|would|is|are|do|does|did|will|any|kya|kaise|kyu|kyun|kab|kaun)\b/i
const REQUEST = /(please|pls|plz|make a video|make one|can you (make|do|cover|explain|show)|could you (make|do|cover|explain)|would love|tutorial on|video on|next video|cover (this|that)|part 2|bana (sakte|do)|banao)/i
const NEGATIVE = /(hate|worst|\bbad\b|boring|clickbait|waste|wrong|didn'?t work|doesn'?t work|not working|error|broken|too fast|too low|can'?t hear|unsubscrib|disappoint|misleading|outdated|annoying|bakwas)/i
const POSITIVE = /(love|great|amazing|awesome|thank|helpful|\bbest\b|so clear|finally|saved|legend|perfect|brilliant|excellent|underrated|\bmast\b|zabardast|badhiya)/i
const SPAM = /(https?:\/\/|www\.|check (out )?my channel|sub(scribe)? to my|whatsapp|telegram|crypto|forex|investment|dm me|\+\d{6,}|free giveaway)/i

export function tagComment(text: string): CommentTags {
  const clean = text.trim()
  const spam = SPAM.test(clean)
  const negative = NEGATIVE.test(clean)
  const positive = POSITIVE.test(clean)
  return {
    question: !spam && (clean.includes('?') || QUESTION_START.test(clean)),
    request: !spam && REQUEST.test(clean),
    // A complaint inside praise ("love it but the audio is too low") still needs attention
    sentiment: negative ? 'negative' : positive ? 'positive' : 'neutral',
    spam,
  }
}

/** Viewers with at least `minComments` comments, most active first. */
export function findSuperfans(comments: InboxComment[], minComments = 2): { name: string; comments: number; likes: number }[] {
  const byAuthor = new Map<string, { name: string; comments: number; likes: number }>()
  for (const c of comments) {
    const entry = byAuthor.get(c.authorName) ?? { name: c.authorName, comments: 0, likes: 0 }
    entry.comments += 1
    entry.likes += c.likeCount
    byAuthor.set(c.authorName, entry)
  }
  return [...byAuthor.values()]
    .filter((a) => a.comments >= minComments)
    .sort((a, b) => b.comments - a.comments || b.likes - a.likes)
}

export function buildInbox(comments: InboxComment[]): InboxItem[] {
  const superfans = new Set(findSuperfans(comments).map((f) => f.name))
  return comments
    .map((c) => {
      const tags = tagComment(c.text)
      const superfan = superfans.has(c.authorName)
      const priority = tags.spam
        ? -1
        : (tags.question ? 30 : 0) + (tags.request ? 20 : 0) + (tags.sentiment === 'negative' ? 25 : 0) + (superfan ? 15 : 0) + Math.min(c.likeCount, 50)
      return { ...c, tags, superfan, priority }
    })
    .sort((a, b) => b.priority - a.priority || b.likeCount - a.likeCount)
}

export function matchesFilter(item: InboxItem, filter: InboxFilter): boolean {
  switch (filter) {
    case 'all': return !item.tags.spam
    case 'questions': return item.tags.question
    case 'requests': return item.tags.request
    case 'negative': return item.tags.sentiment === 'negative'
    case 'superfans': return item.superfan && !item.tags.spam
    case 'spam': return item.tags.spam
  }
}

/** Link that opens the comment highlighted on its video. */
export function commentUrl(videoId: string, commentId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&lc=${encodeURIComponent(commentId)}`
}
