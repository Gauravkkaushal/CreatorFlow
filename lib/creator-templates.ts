/**
 * Offline generators used in demo mode (and as a fallback shape for the AI):
 * title ideas, repurposed posts and comment replies built from templates.
 */
import { tagComment } from '@/lib/comments'

export interface RepurposeInput {
  title: string
  description?: string
  questions?: string[]
  keywords?: string[]
}

export interface RepurposeOutput {
  shorts: { hook: string; angle: string; caption: string }[]
  communityPost: { text: string; pollOptions: string[] }
  xPost: string
  instagramCaption: string
}

/** Platform limits shown next to each piece. */
export const PLATFORM_LIMITS = { x: 280, instagram: 2200, community: 1500, shortsCaption: 100 } as const

function titleCase(text: string): string {
  const small = new Set(['a', 'an', 'and', 'or', 'the', 'of', 'in', 'on', 'to', 'for', 'vs', 'with'])
  return text
    .trim()
    .split(/\s+/)
    .map((word, i) => (/[A-Z]/.test(word.slice(1)) || /\d/.test(word) ? word : i > 0 && small.has(word.toLowerCase()) ? word.toLowerCase() : word[0].toUpperCase() + word.slice(1)))
    .join(' ')
}

/** The subject of a title, without the "(Complete Guide 2026)" style tail. */
export function topicOf(title: string): string {
  return title.replace(/\s*[([|].*$/, '').replace(/[:–-].*$/, '').trim() || title.trim()
}

/** "Build a REST API with Express" -> "REST API with Express": the thing, without the verb in front. */
export function subjectOf(title: string): string {
  const topic = topicOf(title)
  const stripped = topic.replace(/^(how to|build(ing)?|learn(ing)?|master(ing)?|mak(e|ing)|creat(e|ing)|set(ting)? up|i tried|why|what is)\s+(an?\s+|the\s+|your\s+)?/i, '')
  return stripped.length >= 3 ? stripped : topic
}

/** Keep the casing the creator used in the topic ("JWT"), else title-case the keyword. */
function keywordCase(keyword: string, topic: string): string {
  const index = topic.toLowerCase().indexOf(keyword.toLowerCase())
  return index >= 0 ? topic.slice(index, index + keyword.length) : titleCase(keyword)
}

export function templateTitles(topicInput: string, keyword = '', year = 2026): string[] {
  const topic = titleCase(topicInput || keyword || 'this topic')
  const key = keyword.trim() ? keywordCase(keyword.trim(), topic) : topic
  return [
    `${topic}: The Complete Guide (${year})`,
    `How ${topic} Actually Works`,
    `7 ${key} Mistakes Beginners Make`,
    `Stop Doing ${key} Wrong`,
    `${topic} Explained in 10 Minutes`,
    `I Tried ${topic} for 30 Days. Here Is What Happened`,
    `The ${key} Guide I Wish I Had`,
    `Why Your ${key} Is Not Working (and the Fix)`,
    `${topic}: What Nobody Tells You`,
    `${key} for Beginners, Step by Step`,
  ]
}

function hashtags(input: RepurposeInput): string[] {
  const source = input.keywords?.length ? input.keywords : subjectOf(input.title).split(/\s+/)
  const tags = source
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((w) => w.length > 2 && !/^(the|and|for|with|you|your|will|that|this|what|actually|use|how|why)$/i.test(w))
    .map((w) => `#${w.toLowerCase()}`)
  return [...new Set(tags)].slice(0, 5)
}

export function templateRepurpose(input: RepurposeInput): RepurposeOutput {
  const topic = subjectOf(input.title)
  const questions = input.questions?.length ? input.questions : [`What is the hardest part of ${topic}?`, `Is ${topic} worth learning?`, `What should I learn after ${topic}?`]
  const tags = hashtags(input)
  return {
    shorts: [
      { hook: `Most people get ${topic} wrong. Here is the fix.`, angle: 'Cut the section where you fix the most common mistake. Open on the error, end on the fix.', caption: `${topic}: the mistake everyone makes ${tags.slice(0, 2).join(' ')}`.trim() },
      { hook: questions[0], angle: 'Answer one viewer question in under 45 seconds. Put the question on screen in the first frame.', caption: `${questions[0]} ${tags[0] ?? ''}`.trim() },
      { hook: `${topic} in 30 seconds`, angle: 'Fast recap of the full video: three steps, one line each, then point to the full video.', caption: `${topic} in 30 seconds. Full video on the channel.` },
    ],
    communityPost: {
      text: `New video is up: ${input.title}\n\nBefore you watch, quick question: what is the hardest part of ${topic} for you right now? I will answer the top replies in the next video.`,
      pollOptions: ['Getting started', 'Making it secure', 'Making it fast', 'Something else (comment)'],
    },
    xPost: `New video: ${input.title}\n\nThe short version: most people get ${topic} wrong at step one. I show the fix, with code you can copy.\n\n${tags.slice(0, 2).join(' ')}`.trim().slice(0, PLATFORM_LIMITS.x),
    instagramCaption: `${topic}, explained without the fluff.\n\nIn the full video I cover:\n• why it matters\n• the setup I use on real projects\n• the mistakes to avoid\n\n${questions[0]} Tell me below.\n\nFull video on YouTube, link in bio.\n\n${tags.join(' ')}`.trim(),
  }
}

/** Three reply drafts that fit what the comment is: a question, a complaint, a request or praise. */
export function templateReplies(comment: string, authorName?: string): string[] {
  const tags = tagComment(comment)
  const name = authorName?.split(' ')[0]
  const hi = name ? `${name}, ` : ''
  if (tags.sentiment === 'negative') {
    return [
      `${hi}thanks for flagging this. You are right, and I will fix it in the next upload.`,
      `Sorry about that${name ? `, ${name}` : ''}. Can you tell me the timestamp or the error you see? I will reply with a fix.`,
      'Fair point. I pinned a correction so others see it too.',
    ]
  }
  if (tags.request) {
    return [
      `${hi}great idea. It is on my list, and I will tag you when it is out.`,
      'A few people asked for this, so it is coming. Anything specific you want me to cover in it?',
      'Adding it to the plan. Thanks for the push!',
    ]
  }
  if (tags.question) {
    return [
      `${hi}good question. Short answer: it depends on your setup. I explain it step by step in the video around the middle section.`,
      'I will cover this properly in a follow-up video. Until then, the docs section on it is a good start.',
      'Great question. Pinning this so others see the answer.',
    ]
  }
  return [
    `${hi}thank you, that means a lot. What should I make next?`,
    'Glad it helped! More like this coming soon.',
    'Thanks for watching and for the kind words.',
  ]
}
