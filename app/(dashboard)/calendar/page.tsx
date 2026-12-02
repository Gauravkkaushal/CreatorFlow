import { Suspense } from 'react'
import { connection } from 'next/server'
import { CalendarView } from './calendar-view'

// Reading the date makes this part request-time, so it streams in with the page and the
// calendar opens on the current month in the first paint instead of after hydration.
async function CalendarForThisMonth() {
  await connection()
  const now = new Date()
  return <CalendarView initialYear={now.getFullYear()} initialMonth={now.getMonth()} />
}

export default function CalendarPage() {
  return (
    <Suspense fallback={<CalendarView />}>
      <CalendarForThisMonth />
    </Suspense>
  )
}
