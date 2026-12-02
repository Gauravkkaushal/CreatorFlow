/**
 * Script studio helpers: word counts, spoken runtime, hook formulas and
 * checks for the first seconds of a video.
 */

export interface ScriptSection {
  id: string
  label: string
  text: string
}

/** Typical speaking speeds, words per minute. */
export const PACES = [
  { id: 'calm', label: 'Calm', wpm: 130 },
  { id: 'normal', label: 'Normal', wpm: 150 },
  { id: 'fast', label: 'Fast', wpm: 170 },
] as const

export function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

export function speakingSeconds(words: number, wpm: number): number {
  if (wpm <= 0) return 0
  return Math.round((words / wpm) * 60)
}

/** 95 -> "1:35" */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const rest = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`
}

export interface HookFormula {
  id: string
  name: string
  when: string
  build: (topic: string, question?: string) => string
}

export const HOOK_FORMULAS: HookFormula[] = [
  {
    id: 'question',
    name: 'Viewer question',
    when: 'You are answering something viewers asked',
    build: (topic, question) => `${question ?? `What is the right way to handle ${topic}?`} A lot of you asked this, so in the next few minutes I will show you exactly how, with code you can copy.`,
  },
  {
    id: 'result',
    name: 'Result first',
    when: 'You can show the end result',
    build: (topic) => `This is what ${topic} looks like when it is done right. By the end of this video you will have built the same thing, step by step.`,
  },
  {
    id: 'mistake',
    name: 'Common mistake',
    when: 'Most people get it wrong',
    build: (topic) => `Most tutorials on ${topic} skip one step, and it is the one that breaks in production. Let me show you what it is and how to fix it.`,
  },
  {
    id: 'story',
    name: 'Short story',
    when: 'You learned it the hard way',
    build: (topic) => `Last year ${topic} cost me a full weekend of debugging. Here is everything I wish someone had told me before I started.`,
  },
  {
    id: 'stakes',
    name: 'Stakes',
    when: 'Getting it wrong is costly',
    build: (topic) => `If you get ${topic} wrong, your users pay for it. Here is the simple setup I use on every project so that never happens.`,
  },
]

export interface HookCheck {
  ok: boolean
  label: string
}

const SLOW_OPENERS = /^(hi|hey|hello|what'?s up|welcome( back)?|namaste|before we (start|begin)|so today)\b/i

/** Checks for the first lines: viewers decide to stay in the first 15 to 30 seconds. */
export function checkHook(text: string, wpm = 150): HookCheck[] {
  const words = countWords(text)
  const seconds = speakingSeconds(words, wpm)
  const trimmed = text.trim()
  return [
    { ok: words > 0 && seconds <= 20, label: words === 0 ? 'Write a hook' : `Takes ${seconds}s to say${seconds > 20 ? ', aim for under 20s' : ''}` },
    { ok: trimmed.length > 0 && !SLOW_OPENERS.test(trimmed), label: SLOW_OPENERS.test(trimmed) ? 'Skip the greeting and start with the payoff' : 'Starts with the payoff, not a greeting' },
    { ok: /\byou(r)?\b/i.test(trimmed), label: /\byou(r)?\b/i.test(trimmed) ? 'Speaks to the viewer' : 'Speak to the viewer with "you"' },
  ]
}

/** First draft of a script from an idea's outline. */
export function draftSections(input: { title: string; outline?: string[]; hook?: string; cta?: string; question?: string }): ScriptSection[] {
  const topic = input.title.replace(/\s*[([].*$/, '').trim() || input.title
  const outline = input.outline?.length ? input.outline : ['Why this matters', 'The core idea', 'Step by step', 'Common mistakes']
  // The outline usually starts with an intro line; the hook covers it
  const body = /^intro/i.test(outline[0]) && outline.length > 1 ? outline.slice(1) : outline
  return [
    { id: 'hook', label: 'Hook', text: input.hook ?? HOOK_FORMULAS[0].build(topic, input.question) },
    ...body.map((point, index) => ({ id: `point-${index + 1}`, label: point.replace(/:.*/, '').trim() || `Point ${index + 1}`, text: '' })),
    { id: 'cta', label: 'Call to action', text: input.cta ?? 'If this helped, subscribe, and tell me in the comments what you want me to cover next.' },
  ]
}
