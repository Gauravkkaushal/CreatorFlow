/**
 * Title scoring. Every point in the score comes from a named check with a
 * plain-language reason, so a creator can see why a title scored what it did.
 */

export type CheckStatus = 'good' | 'warn' | 'bad'

export interface TitleCheck {
  id: 'length' | 'keyword' | 'specific' | 'curiosity' | 'caps' | 'punctuation' | 'words' | 'context'
  label: string
  status: CheckStatus
  detail: string
  /** Points this check can add to the score. */
  weight: number
}

export interface TitleScore {
  score: number
  checks: TitleCheck[]
}

/** Characters YouTube shows before cutting a title, roughly, per surface. */
export const TITLE_LIMITS = { mobileFeed: 55, desktopFeed: 70, max: 100 } as const

const CURIOSITY_WORDS = [
  'why', 'how', 'secret', 'mistake', 'mistakes', 'never', 'stop', 'finally', 'actually', 'truth', 'nobody',
  'best', 'worst', 'vs', 'before', 'after', 'without', 'real', 'really', 'wrong', 'wish', 'tried', 'happened',
  'hidden', 'everyone', 'only', 'simple', 'fast', 'faster', 'easy', 'complete', 'explained', 'kaise', 'kyun', 'sach',
]

const STATUS_FACTOR: Record<CheckStatus, number> = { good: 1, warn: 0.5, bad: 0 }

function words(title: string): string[] {
  return title.split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean)
}

/** Cut a title where a given surface would, adding an ellipsis. */
export function truncateTitle(title: string, limit: number): string {
  const clean = title.trim()
  if (clean.length <= limit) return clean
  const cut = clean.slice(0, limit)
  const lastSpace = cut.lastIndexOf(' ')
  return (lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd() + '…'
}

export function scoreTitle(title: string, keyword = ''): TitleScore {
  const clean = title.trim()
  const length = clean.length
  const list = words(clean)
  const lower = clean.toLowerCase()
  const checks: TitleCheck[] = []

  // Length: the whole title should survive the desktop feed, ideally the mobile feed too
  if (length === 0) {
    checks.push({ id: 'length', label: 'Length', status: 'bad', detail: 'Write a title to score it.', weight: 20 })
  } else if (length < 15) {
    checks.push({ id: 'length', label: 'Length', status: 'bad', detail: `${length} characters. Too short to tell viewers what they get. Aim for 40 to 60.`, weight: 20 })
  } else if (length < 25) {
    checks.push({ id: 'length', label: 'Length', status: 'warn', detail: `${length} characters. Short titles often leave out what the viewer gets. Aim for 40 to 60.`, weight: 20 })
  } else if (length <= TITLE_LIMITS.mobileFeed + 5) {
    checks.push({ id: 'length', label: 'Length', status: 'good', detail: `${length} characters. Shows in full on phones and desktop.`, weight: 20 })
  } else if (length <= TITLE_LIMITS.desktopFeed) {
    checks.push({ id: 'length', label: 'Length', status: 'warn', detail: `${length} characters. Phones cut it near ${TITLE_LIMITS.mobileFeed}, so put the key words first.`, weight: 20 })
  } else {
    checks.push({ id: 'length', label: 'Length', status: 'bad', detail: `${length} characters. Most surfaces cut it after ${TITLE_LIMITS.desktopFeed}.`, weight: 20 })
  }

  // Keyword: present, and early enough to survive truncation
  const key = keyword.trim().toLowerCase()
  if (key) {
    const index = lower.indexOf(key)
    if (index === -1) {
      checks.push({ id: 'keyword', label: 'Search keyword', status: 'bad', detail: `"${keyword.trim()}" is not in the title, so search has less to match.`, weight: 20 })
    } else if (index + key.length <= TITLE_LIMITS.mobileFeed) {
      checks.push({ id: 'keyword', label: 'Search keyword', status: 'good', detail: `"${keyword.trim()}" appears early, before the mobile cut.`, weight: 20 })
    } else {
      checks.push({ id: 'keyword', label: 'Search keyword', status: 'warn', detail: `"${keyword.trim()}" is there but after the mobile cut. Move it forward.`, weight: 20 })
    }
  }

  // Specific numbers make the payoff concrete
  checks.push(/\d/.test(clean)
    ? { id: 'specific', label: 'Specific', status: 'good', detail: 'Has a number, which makes the payoff concrete.', weight: 10 }
    : { id: 'specific', label: 'Specific', status: 'warn', detail: 'No number. A count, time or year can make the payoff concrete.', weight: 10 })

  // Curiosity or emotional pull
  const pull = list.filter((w) => CURIOSITY_WORDS.includes(w.toLowerCase()))
  checks.push(pull.length > 0
    ? { id: 'curiosity', label: 'Curiosity', status: 'good', detail: `"${pull[0]}" gives a reason to click.`, weight: 15 }
    : { id: 'curiosity', label: 'Curiosity', status: 'warn', detail: 'Reads like a label. Add a reason to click: a mistake, a result, a why.', weight: 15 })

  // Shouting
  const capsWords = list.filter((w) => w.length > 2 && /\p{L}/u.test(w) && w === w.toUpperCase())
  const capsShare = list.length ? capsWords.length / list.length : 0
  checks.push(capsShare > 0.3
    ? { id: 'caps', label: 'Capitals', status: 'bad', detail: `${capsWords.length} of ${list.length} words are in capitals. It reads as shouting.`, weight: 10 }
    : { id: 'caps', label: 'Capitals', status: 'good', detail: capsWords.length ? `One or two words in capitals is fine for emphasis.` : 'No shouting.', weight: 10 })

  // Punctuation spam
  checks.push(/[!?]{2,}/.test(clean) || (clean.match(/!/g)?.length ?? 0) > 1
    ? { id: 'punctuation', label: 'Punctuation', status: 'bad', detail: 'Repeated ! or ? looks like clickbait.', weight: 10 }
    : { id: 'punctuation', label: 'Punctuation', status: 'good', detail: 'Clean punctuation.', weight: 10 })

  // Word count: enough to say something, few enough to scan
  checks.push(list.length >= 4 && list.length <= 12
    ? { id: 'words', label: 'Scannable', status: 'good', detail: `${list.length} words, easy to read at a glance.`, weight: 10 }
    : { id: 'words', label: 'Scannable', status: 'warn', detail: `${list.length} word${list.length === 1 ? '' : 's'}. 4 to 12 reads best in a feed.`, weight: 10 })

  // Context in brackets or after a separator
  checks.push(/[([|:\-–]/.test(clean)
    ? { id: 'context', label: 'Context', status: 'good', detail: 'Adds context (year, format or audience) after a separator.', weight: 5 }
    : { id: 'context', label: 'Context', status: 'warn', detail: 'Optional: add context like (2026) or "for beginners".', weight: 5 })

  const total = checks.reduce((sum, c) => sum + c.weight, 0)
  const earned = checks.reduce((sum, c) => sum + c.weight * STATUS_FACTOR[c.status], 0)
  return { score: length === 0 ? 0 : Math.round((earned / total) * 100), checks }
}

export function scoreTone(score: number): 'good' | 'warn' | 'bad' {
  return score >= 75 ? 'good' : score >= 55 ? 'warn' : 'bad'
}
