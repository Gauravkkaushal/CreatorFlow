import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

// Dates are formatted with the built-in Intl APIs instead of date-fns, which kept about
// 15 KB of compressed formatting code in the bundle that every page downloads.
const DATE_FORMAT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const WEEKDAY_FORMAT = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
const TIME_FORMAT = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
const RELATIVE_FORMAT = new Intl.RelativeTimeFormat('en', { numeric: 'always' })

function toDate(date: Date | string): Date {
  return typeof date === 'string' ? new Date(date) : date
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** "Sep 15, 2026" */
export function formatDate(date: Date | string): string {
  return DATE_FORMAT.format(toDate(date))
}

/** "Tue, Dec 8 · 6:00 PM" */
export function formatDateTime(date: Date | string): string {
  const d = toDate(date)
  return `${WEEKDAY_FORMAT.format(d)} · ${TIME_FORMAT.format(d)}`
}

const RELATIVE_STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['second', 60],
  ['minute', 60],
  ['hour', 24],
  ['day', 30],
  ['month', 12],
  ['year', Infinity],
]

/** "just now", "5 minutes ago", "2 hours ago", "in 3 days" */
export function formatRelativeTime(date: Date | string): string {
  const diffInSec = Math.round((toDate(date).getTime() - Date.now()) / 1000)
  if (Math.abs(diffInSec) < 60) return 'just now'
  let value = diffInSec
  for (const [unit, size] of RELATIVE_STEPS) {
    const rounded = Math.round(value)
    if (Math.abs(rounded) < size) return RELATIVE_FORMAT.format(rounded, unit)
    value /= size
  }
  return RELATIVE_FORMAT.format(Math.round(value), 'year')
}

/**
 * Format a number into a compact human-readable string.
 * Correctly handles boundaries: 999_500+ → "1M", not "1000K".
 */
export function formatNumber(n: number): string {
  const abs = Math.abs(n)
  if (abs >= 1_000_000) {
    const val = n / 1_000_000
    return `${parseFloat(val.toFixed(1))}M`
  }
  if (abs >= 1_000) {
    const roundedK = parseFloat((n / 1_000).toFixed(1))
    if (Math.abs(roundedK) >= 1000) {
      return `${parseFloat((n / 1_000_000).toFixed(1))}M`
    }
    return `${roundedK}K`
  }
  return n.toString()
}

export function formatDuration(iso: string): string {
  // Parse ISO 8601 duration PT32M15S → "32:15"
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!match) return iso
  const h = parseInt(match[1] ?? '0')
  const m = parseInt(match[2] ?? '0')
  const s = parseInt(match[3] ?? '0')
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text
  return text.slice(0, length).trim() + '…'
}

/**
 * Returns up to 2 uppercase initials from a display name.
 * Returns '?' for empty/blank input.
 */
export function getInitials(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return '?'
  return trimmed
    .split(' ')
    .map((n) => n[0] ?? '')
    .filter(Boolean)
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export function generateId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export function isValidUrl(url: string): boolean {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

// Content status helpers
export type ContentStatus = 'idea' | 'draft' | 'approved' | 'scheduled' | 'published'

export const STATUS_CONFIG: Record<ContentStatus, { label: string; color: string; bgColor: string }> = {
  idea: { label: 'Idea', color: 'text-slate-600', bgColor: 'bg-slate-100' },
  draft: { label: 'Draft', color: 'text-yellow-700', bgColor: 'bg-yellow-100' },
  approved: { label: 'Approved', color: 'text-green-700', bgColor: 'bg-green-100' },
  scheduled: { label: 'Scheduled', color: 'text-indigo-700', bgColor: 'bg-indigo-100' },
  published: { label: 'Published', color: 'text-violet-700', bgColor: 'bg-violet-100' },
}

export const VALID_STATUS_TRANSITIONS: Record<ContentStatus, ContentStatus[]> = {
  idea: ['draft', 'approved'],
  draft: ['approved', 'idea'],
  approved: ['scheduled', 'draft'],
  scheduled: ['published', 'approved'],
  published: [],
}

export function canTransitionTo(from: ContentStatus, to: ContentStatus): boolean {
  return VALID_STATUS_TRANSITIONS[from].includes(to)
}
