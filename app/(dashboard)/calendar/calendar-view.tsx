'use client'

import { useState, useEffect } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Radio,
  Video,
  Zap,
  Calendar,
} from 'lucide-react'
import { DEMO_CONTENT_IDEAS, isClientDemoMode } from '@/lib/demo-mode'
import { useIdeas, useCreateIdea, useUpdateIdea } from '@/lib/use-ideas'

import { cn, formatDate } from '@/lib/utils'
import { Modal } from '@/components/ui/modal'
import { PageHeader } from '@/components/ui/page-header'

const isDemo = isClientDemoMode()

// ─── Calendar helpers ───────────────────────────────────────────────────────
function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay()
}

function startOfWeek(date: Date) {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - start.getDay())
  return start
}

function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function isSameDay(first: Date, second: Date) {
  return first.getFullYear() === second.getFullYear() && first.getMonth() === second.getMonth() && first.getDate() === second.getDate()
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

type EventType = 'video' | 'livestream' | 'short'

interface Event {
  id: string
  title: string
  date: Date
  type: EventType
  status: 'scheduled' | 'published'
  color: string
}

// ─── Event data (absolute hardcoded dates — no runtime Date.now() calls) ──────
const INITIAL_EVENTS: Event[] = [
  {
    id: 'ev-1',
    title: 'JWT Auth Guide',
    date: new Date('2026-12-09T00:00:00'),
    type: 'video',
    status: 'scheduled',
    color: '#a1a1a6',
  },
  {
    id: 'ev-2',
    title: 'Live Q&A Stream',
    date: new Date('2026-12-11T00:00:00'),
    type: 'livestream',
    status: 'scheduled',
    color: '#ff5c74',
  },
  {
    id: 'ev-3',
    title: 'RSC Quick Take',
    date: new Date('2026-11-30T00:00:00'),
    type: 'short',
    status: 'published',
    color: '#85858b',
  },
]

const TYPE_CONFIG = {
  video: { icon: Video, color: '#a1a1a6', label: 'Video', bg: '' },
  livestream: { icon: Radio, color: '#ff5c74', label: 'Live stream', bg: '' },
  short: { icon: Zap, color: '#85858b', label: 'Short', bg: '' },
}

/**
 * The calendar itself. The server passes the current month when it knows it, so the right
 * month is in the first paint; without it (the loading fallback) the grid stays hidden until
 * the browser supplies today's date, rather than flashing a wrong month.
 */
export function CalendarView({ initialYear, initialMonth }: { initialYear?: number; initialMonth?: number }) {
  // Static defaults — overridden client-side in useEffect to avoid prerender errors
  const [currentYear, setCurrentYear] = useState(initialYear ?? 2026)
  const [currentMonth, setCurrentMonth] = useState(initialMonth ?? 9)
  const dateKnown = initialYear !== undefined
  const [today, setToday] = useState<Date | null>(null)
  const [demoEvents, setDemoEvents] = useState<Event[]>(INITIAL_EVENTS)
  const ideas = useIdeas(!isDemo)
  const createIdea = useCreateIdea()
  const updateIdea = useUpdateIdea()
  // Live calendar = saved ideas that have a date
  const events: Event[] = isDemo
    ? demoEvents
    : (ideas.data ?? []).filter((idea) => idea.scheduledDate).map((idea) => ({
        id: idea._id,
        title: idea.title,
        date: new Date(idea.scheduledDate!),
        type: idea.contentType,
        status: idea.status === 'published' ? 'published' : 'scheduled',
        color: TYPE_CONFIG[idea.contentType].color,
      }))
  const unscheduledIdeas = isDemo ? DEMO_CONTENT_IDEAS : (ideas.data ?? []).filter((idea) => !idea.scheduledDate)
  // Set when a saved idea is picked in the add-event form, so it gets scheduled instead of duplicated
  const [pickedIdeaId, setPickedIdeaId] = useState<string | null>(null)
  const saveError = (createIdea.error ?? updateIdea.error)?.message
  const [weekAnchor, setWeekAnchor] = useState(() => new Date(initialYear ?? 2026, initialMonth ?? 9, 1))

  useEffect(() => {
    const now = new Date()
    setToday(now)
    setCurrentYear(now.getFullYear())
    setCurrentMonth(now.getMonth())
    setWeekAnchor(now)
  }, [])
  const [view, setView] = useState<'month' | 'week'>('month')
  const [showModal, setShowModal] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)

  // New event form
  const [newTitle, setNewTitle] = useState('')
  const [newType, setNewType] = useState<EventType>('video')

  const daysInMonth = getDaysInMonth(currentYear, currentMonth)
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth)
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(weekAnchor), index))
  const calendarCells: (Date | null)[] = view === 'month'
    ? [...Array.from({ length: firstDay }, () => null), ...Array.from({ length: daysInMonth }, (_, index) => new Date(currentYear, currentMonth, index + 1))]
    : weekDays

  const prevMonth = () => {
    if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear(y => y - 1) }
    else setCurrentMonth(m => m - 1)
  }

  const nextMonth = () => {
    if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear(y => y + 1) }
    else setCurrentMonth(m => m + 1)
  }

  const prevPeriod = () => {
    if (view === 'week') setWeekAnchor((date) => addDays(date, -7))
    else prevMonth()
  }

  const nextPeriod = () => {
    if (view === 'week') setWeekAnchor((date) => addDays(date, 7))
    else nextMonth()
  }

  const getEventsForDate = (date: Date) => events.filter((event) => isSameDay(new Date(event.date), date))

  const handleAddEvent = async () => {
    if (!newTitle.trim() || !selectedDate) return
    if (!isDemo) {
      const scheduledDate = selectedDate.toISOString()
      const picked = ideas.data?.find((idea) => idea._id === pickedIdeaId)
      try {
        if (picked) {
          await updateIdea.mutateAsync({ id: picked._id, scheduledDate, status: picked.status === 'published' ? 'published' : 'scheduled' })
        } else {
          await createIdea.mutateAsync({ title: newTitle.trim().slice(0, 200), contentType: newType, status: 'scheduled', scheduledDate })
        }
        setShowModal(false)
      } catch {
        // saveError shows the message in the form
      }
      return
    }
    const newEvent: Event = {
      id: `ev-${Date.now()}`,
      title: newTitle,
      date: selectedDate,
      type: newType,
      status: 'scheduled' as const,
      color: TYPE_CONFIG[newType].color,
    }
    setDemoEvents((prev) => [...prev, newEvent])
    setShowModal(false)
  }

  const handleRemoveEvent = (id: string) => {
    // Live: only unschedule, so the idea stays in the content planner
    if (isDemo) setDemoEvents((prev) => prev.filter((e) => e.id !== id))
    else updateIdea.mutate({ id, scheduledDate: null, ...(ideas.data?.find((i) => i._id === id)?.status === 'scheduled' && { status: 'approved' }) })
    setSelectedEvent(null)
  }

  const switchView = (v: 'month' | 'week') => {
    if (v === view) return
    if (v === 'week') {
      const isViewingCurrentMonth = today !== null && today.getFullYear() === currentYear && today.getMonth() === currentMonth
      setWeekAnchor(isViewingCurrentMonth ? today : new Date(currentYear, currentMonth, 1))
    } else {
      setCurrentYear(weekAnchor.getFullYear())
      setCurrentMonth(weekAnchor.getMonth())
    }
    setView(v)
  }

  const isToday = (date: Date) => today !== null && isSameDay(today, date)
  const calendarLabel = view === 'week'
    ? `${MONTHS[weekDays[0].getMonth()]} ${weekDays[0].getDate()} – ${MONTHS[weekDays[6].getMonth()]} ${weekDays[6].getDate()}, ${weekDays[6].getFullYear()}`
    : `${MONTHS[currentMonth]} ${currentYear}`

  return (
    <div className="flex h-[calc(100vh-7.5rem)] min-h-[640px] flex-col gap-6">
      <PageHeader
        className="shrink-0"
        title="Publishing calendar"
        description="Uploads and live streams, scheduled by day"
        actions={
        <>
          <div className="flex h-9 rounded-lg border border-line bg-canvas p-0.5" role="group" aria-label="Calendar view">
            {(['month', 'week'] as const).map((v) => (
              <button
                key={v}
                onClick={() => switchView(v)}
                aria-pressed={view === v}
                className={`rounded-md px-3 text-[13px] capitalize transition-colors ${
                  view === v ? 'bg-raised text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]' : 'text-fg-3 hover:text-fg'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <button
            onClick={() => { setSelectedDate(today); setShowModal(true); setNewTitle(''); setNewType('video'); setSelectedEvent(null); setPickedIdeaId(null); createIdea.reset(); updateIdea.reset() }}
            className="btn btn-primary"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} /> Schedule
          </button>
        </>
        }
      />

      {/* Calendar */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-card">
        {/* Month nav */}
        <div className="flex h-14 items-center justify-between border-b border-line px-3">
          <button onClick={prevPeriod} aria-label="Previous" className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-2 transition-colors hover:bg-raised hover:text-fg">
            <ChevronLeft className="h-[18px] w-[18px]" strokeWidth={1.5} />
          </button>
          <div className="flex items-center gap-3">
            <h2 className={`text-base font-medium text-fg transition-opacity duration-200 ${dateKnown || today ? 'opacity-100' : 'opacity-0'}`}>
              {calendarLabel}
            </h2>
            <button
              onClick={() => { const target = today ?? new Date(currentYear, currentMonth, 1); setCurrentYear(target.getFullYear()); setCurrentMonth(target.getMonth()); setWeekAnchor(target) }}
              className="btn btn-ghost h-7 px-2 text-xs"
            >
              Today
            </button>
          </div>
          <button onClick={nextPeriod} aria-label="Next" className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-2 transition-colors hover:bg-raised hover:text-fg">
            <ChevronRight className="h-[18px] w-[18px]" strokeWidth={1.5} />
          </button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 border-b border-line bg-card">
          {DAYS.map((d) => (
            <div key={d} className="meta py-2 text-center">
              {d}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className={`grid min-h-0 flex-1 grid-cols-7 transition-opacity duration-200 ${dateKnown || today ? 'opacity-100' : 'opacity-0'}`} style={{ gridTemplateRows: `repeat(${Math.ceil(calendarCells.length / 7)}, minmax(0, 1fr))` }}>
          {calendarCells.map((date, index) => {
            if (!date) return <div key={`empty-${index}`} className="min-h-0 border-b border-r border-line bg-canvas/60" />
            const dayEvents = getEventsForDate(date)
            const isTd = isToday(date)

            return (
              <div
                key={date.toISOString()}
                onClick={() => { setSelectedDate(date); setSelectedEvent(null); setShowModal(true); setNewTitle(''); setNewType('video'); setPickedIdeaId(null); createIdea.reset(); updateIdea.reset() }}
                className={`min-h-0 overflow-hidden border-b border-r border-line p-2.5 cursor-pointer hover:bg-raised transition-colors ${
                  isTd ? 'bg-raised/60' : ''
                }`}
              >
                <div className={`mb-1 flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs tabular-nums ${
                  isTd ? 'bg-accent text-white' : 'text-fg-2'
                }`}>
                  {date.getDate()}
                </div>
                <div className="space-y-0.5">
                  {dayEvents.slice(0, 2).map((ev) => {
                    const cfg = TYPE_CONFIG[ev.type]
                    return (
                      <div
                        key={ev.id}
                        onClick={(e) => { e.stopPropagation(); setSelectedEvent(ev); setShowModal(false) }}
                        className={cn('flex h-6 cursor-pointer items-center gap-1.5 truncate rounded-md border border-line bg-card px-1.5 text-xs transition-colors hover:border-line-strong', ev.status === 'published' ? 'text-fg-3' : 'text-fg')}
                      >
                        <cfg.icon className="h-3 w-3 shrink-0" style={{ color: cfg.color }} strokeWidth={1.5} />
                        <span className="truncate">{ev.title}</span>
                      </div>
                    )
                  })}
                  {dayEvents.length > 2 && (
                    <div className="meta pl-1">{dayEvents.length - 2} more</div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Event detail side panel */}
      {selectedEvent && (
        <div className="fixed inset-y-0 right-0 z-40 flex w-80 flex-col border-l border-line-strong bg-card shadow-[-12px_0_32px_rgb(0_0_0/0.35)]">
          <div className="flex items-center justify-between p-5 border-b border-line">
            <h3 className="text-base font-medium text-fg">Details</h3>
            <button onClick={() => setSelectedEvent(null)} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-3 transition-colors hover:bg-raised hover:text-fg">
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>
          <div className="p-5 flex-1 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-raised">
                {(() => {
                  const cfg = TYPE_CONFIG[selectedEvent.type]
                  return <cfg.icon className="h-[18px] w-[18px]" style={{ color: cfg.color }} strokeWidth={1.5} />
                })()}
              </div>
              <div>
                <h4 className="font-medium text-fg">{selectedEvent.title}</h4>
                <p className="meta mt-0.5">{TYPE_CONFIG[selectedEvent.type].label}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-fg-2">
              <Calendar className="w-4 h-4 text-fg-3" strokeWidth={1.5} />
              {formatDate(selectedEvent.date)}
            </div>
            <div className="flex items-center gap-2">
              <span className="tag">
                <span className={`h-1.5 w-1.5 rounded-full ${selectedEvent.status === 'published' ? 'bg-positive' : 'bg-accent-ink'}`} />
                {selectedEvent.status === 'published' ? 'Published' : 'Scheduled'}
              </span>
            </div>
          </div>
          <div className="p-5 border-t border-line space-y-2">
            <button
              onClick={() => handleRemoveEvent(selectedEvent.id)}
              className="btn w-full border border-negative/30 text-negative hover:bg-negative-soft"
            >
              Remove from calendar
            </button>
          </div>
        </div>
      )}

      {/* Add Event Modal */}
      {showModal && (
        <Modal label="Schedule a video or stream" onClose={() => setShowModal(false)}>
          <div className="bg-card border border-line rounded-xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-line">
              <h2 className="text-base font-medium text-fg">Schedule a video or stream</h2>
              <button onClick={() => setShowModal(false)} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-3 transition-colors hover:bg-raised hover:text-fg">
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <p className="label">Date</p>
                <div className="flex h-9 items-center gap-2 rounded-lg border border-line bg-raised px-3">
                  <Calendar className="w-4 h-4 text-fg-3" strokeWidth={1.5} />
                  <span className="text-sm text-fg">{selectedDate ? formatDate(selectedDate) : '—'}</span>
                </div>
              </div>
              <div>
                <label htmlFor="event-title" className="label">Title</label>
                <input
                  id="event-title"
                  type="text"
                  required
                  placeholder="JWT authentication tutorial"
                  value={newTitle}
                  onChange={(e) => { setNewTitle(e.target.value); setPickedIdeaId(null) }}
                  className="field"
                />
              </div>
              <div>
                <p className="label">Type</p>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.entries(TYPE_CONFIG) as [EventType, typeof TYPE_CONFIG['video']][]).map(([type, cfg]) => (
                    <button
                      key={type}
                      onClick={() => setNewType(type)}
                      aria-pressed={newType === type}
                      className={`flex flex-col items-center gap-1.5 rounded-lg border p-3 transition-colors ${
                        newType === type ? 'border-accent-ink/50 bg-accent-soft' : 'border-line hover:border-line-strong'
                      }`}
                    >
                      <cfg.icon className={`h-[18px] w-[18px] ${newType === type ? 'text-fg' : 'text-fg-3'}`} strokeWidth={1.5} />
                      <span className={`text-xs ${newType === type ? 'text-fg' : 'text-fg-3'}`}>
                        {cfg.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              {/* Quick add from ideas */}
              {saveError && <p role="alert" className="rounded-lg border border-negative/30 bg-negative-soft px-3 py-2 text-[13px] text-fg">{saveError}</p>}
              {unscheduledIdeas.length > 0 && (
                <div>
                  <p className="label">Or pick one of your ideas</p>
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {unscheduledIdeas.map((idea) => (
                      <button
                        key={idea._id}
                        onClick={() => { setNewTitle(idea.title); setNewType(idea.contentType); setPickedIdeaId(idea._id) }}
                        className="w-full text-left px-2.5 py-1.5 text-xs text-fg-2 hover:bg-raised hover:text-fg rounded-lg transition-colors truncate"
                      >
                        {idea.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="flex gap-3 p-5 border-t border-line">
              <button onClick={() => setShowModal(false)} className="btn btn-secondary flex-1">
                Cancel
              </button>
              <button
                onClick={handleAddEvent}
                disabled={!newTitle.trim()}
                className="btn btn-primary flex-1"
              >
                Add to calendar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
