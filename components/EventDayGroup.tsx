'use client'

import { EventSummary } from "@/lib/types"
import { formatLongDate, pluralProvas, relativeDays } from "@/lib/event-utils"
import { EventRow } from "@/components/EventRow"

export interface DayGroup {
  day: string
  events: EventSummary[]
}

// Expects events sorted by start date.
export function groupByDay(events: EventSummary[]): DayGroup[] {
  const groups: DayGroup[] = []
  for (const event of events) {
    const last = groups[groups.length - 1]
    if (last && last.day === event.date) last.events.push(event)
    else groups.push({ day: event.date, events: [event] })
  }
  return groups
}

interface EventDayGroupProps {
  group: DayGroup
  today: string | null
  distanceKm?: (event: EventSummary) => number | null
  // Races on this day across all pages, when the group is a page slice
  dayTotal?: number
}

export function EventDayGroup({ group, today, distanceKm, dayTotal }: EventDayGroupProps) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1">
        <h2 className="m-0 font-display text-xl font-semibold">{formatLongDate(group.day)}</h2>
        <span className="text-sm text-muted-foreground">
          {today && `${relativeDays(group.day, today)} · `}
          {pluralProvas(dayTotal ?? group.events.length)}
        </span>
      </div>
      {group.events.map(event => (
        <EventRow key={event.id} event={event} today={today} distanceKm={distanceKm?.(event)} />
      ))}
    </section>
  )
}
