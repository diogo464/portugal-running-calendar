'use client'

import { useEffect, useMemo, useRef, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { EventSummary, ListFilters } from "@/lib/types"
import {
  addDays, countActiveFilters, distanceToEvent, eventEnd, formatShortDate, matchesFilters, MONTHS_LONG, pluralProvas,
  WEEKDAYS_LONG, WEEKDAYS_SHORT, weekdayIndex,
} from "@/lib/event-utils"
import { cn, formatDateKey, getPortugueseHolidays } from "@/lib/utils"
import { useEvents } from "@/hooks/useEvents"
import { useToday } from "@/hooks/useToday"
import { defaultListFilters, useFilterContext } from "@/hooks/useFilterContext"
import { useFilterLocation } from "@/hooks/useFilterLocation"
import { PageLayout } from "@/components/PageLayout"
import { SegmentedControl } from "@/components/Chips"
import { DistrictOption, ListFiltersPanel } from "@/components/ListFiltersPanel"
import { DayGroup, EventDayGroup } from "@/components/EventDayGroup"
import { PAGE_SIZE, pageCount, Pagination } from "@/components/Pagination"

type View = "month" | "year"

const HEAT = [
  { min: 11, className: "bg-heat-4", label: "11+" },
  { min: 6, className: "bg-heat-3", label: "6–10" },
  { min: 3, className: "bg-heat-2", label: "3–5" },
  { min: 1, className: "bg-heat-1", label: "1–2" },
]

function heatClass(count: number): string {
  return HEAT.find(h => count >= h.min)?.className ?? "bg-surface"
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function dayKey(year: number, month: number, day: number): string {
  return formatDateKey(new Date(year, month, day))
}

function monthCells(year: number, month: number): (string | null)[] {
  const cells: (string | null)[] = Array(weekdayIndex(dayKey(year, month, 1))).fill(null)
  const days = new Date(year, month + 1, 0).getDate()
  for (let d = 1; d <= days; d++) cells.push(dayKey(year, month, d))
  while (cells.length % 7) cells.push(null)
  return cells
}

function dayLabel(day: string): string {
  return `${WEEKDAYS_LONG[weekdayIndex(day)]}, ${Number(day.slice(8))} de ${MONTHS_LONG[Number(day.slice(5, 7)) - 1]}`
}

interface Stats {
  total: number
  weekendPct: number
  days: number
  busiest: { day: string, count: number } | null
}

// Multi-day events appear on each day they span but count once in total and weekendPct.
function computeStats(byDay: Map<string, EventSummary[]>, prefix: string): Stats {
  const all = new Set<number>(), weekend = new Set<number>()
  let days = 0
  let busiest: Stats["busiest"] = null
  for (const [day, events] of byDay) {
    if (!day.startsWith(prefix)) continue
    days += 1
    const isWeekend = weekdayIndex(day) >= 5
    for (const event of events) {
      all.add(event.id)
      if (isWeekend) weekend.add(event.id)
    }
    if (!busiest || events.length > busiest.count) busiest = { day, count: events.length }
  }
  const total = all.size
  return { total, weekendPct: total ? Math.round(weekend.size / total * 100) : 0, days, busiest }
}

export function CalendarView({ districts }: { districts: DistrictOption[] }) {
  const today = useToday()
  const { events } = useEvents()
  const { getFilters, setFilters } = useFilterContext()
  const filters = getFilters("calendario")
  const setCalendarFilters = (next: ListFilters) => setFilters("calendario", next)
  const location = useFilterLocation(filters, setCalendarFilters)

  const [view, setView] = useState<View>("month")
  const [cursor, setCursor] = useState<{ year: number, month: number } | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [page, setPage] = useState(1)
  const listTop = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!today || cursor) return
    const [y, m] = today.split("-").map(Number)
    setCursor({ year: y, month: m - 1 })
  }, [today, cursor])

  useEffect(() => setPage(1), [selected, filters])

  const byDay = useMemo(() => {
    const map = new Map<string, EventSummary[]>()
    if (!today) return map
    for (const event of events) {
      if (!matchesFilters(event, filters, today)) continue
      const end = eventEnd(event)
      for (let day = event.date; day <= end; day = addDays(day, 1)) {
        const list = map.get(day)
        if (list) list.push(event)
        else map.set(day, [event])
      }
    }
    return map
  }, [events, filters, today])

  if (!today || !cursor) {
    return (
      <PageLayout>
        <h1 className="sr-only">Calendário de provas de corrida em Portugal</h1>
        <div className="mx-auto max-w-[1260px] px-4 sm:px-6 py-8">
          <div className="h-[600px] rounded-2xl bg-surface border border-border animate-pulse" />
        </div>
      </PageLayout>
    )
  }

  const { year, month } = cursor
  const holidays = new Map(getPortugueseHolidays(year).map(h => [h.date, h.name]))
  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`
  const stats = computeStats(byDay, view === "month" ? monthPrefix : `${year}-`)
  const monthHolidays = getPortugueseHolidays(year).filter(h => h.date.startsWith(monthPrefix))

  const move = (delta: number) => {
    if (view === "year") return setCursor({ year: year + delta, month })
    const date = new Date(year, month + delta, 1)
    setCursor({ year: date.getFullYear(), month: date.getMonth() })
  }

  const toggleDay = (day: string) => setSelected(prev => {
    const next = new Set(prev)
    if (next.has(day)) next.delete(day)
    else next.add(day)
    return next
  })

  const selectedEntries = [...selected].sort().flatMap(day => (byDay.get(day) ?? []).map(event => ({ day, event })))
  const selectedCount = new Set(selectedEntries.map(entry => entry.event.id)).size
  const totalPages = pageCount(selectedEntries.length)
  const pageGroups: DayGroup[] = []
  for (const { day, event } of selectedEntries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)) {
    const last = pageGroups[pageGroups.length - 1]
    if (last?.day === day) last.events.push(event)
    else pageGroups.push({ day, events: [event] })
  }
  const changePage = (next: number) => {
    setPage(next)
    listTop.current?.scrollIntoView({ block: "start" })
  }
  const title = view === "month" ? `${capitalize(MONTHS_LONG[month])} ${year}` : String(year)
  const scope = view === "month" ? "este mês" : "este ano"

  return (
    <PageLayout>
      <h1 className="sr-only">Calendário de provas de corrida em Portugal</h1>
      <div className="mx-auto max-w-[1260px] px-4 sm:px-6 pt-8 pb-14 flex flex-wrap gap-8 items-start">
        <ListFiltersPanel
          filters={filters}
          onChange={setCalendarFilters}
          onClear={() => { location.reset(); setCalendarFilters(defaultListFilters) }}
          districts={districts}
          activeCount={countActiveFilters(filters)}
          location={location}
          showPeriod={false}
        />
        <main className="@container flex-[999_1_560px] min-w-0 flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <NavButton label={view === "month" ? "Mês anterior" : "Ano anterior"} onClick={() => move(-1)}>
                <ChevronLeft className="size-[18px]" aria-hidden="true" />
              </NavButton>
              <h2 className="m-0 font-display text-[28px] sm:text-4xl font-bold min-w-[200px] sm:min-w-[260px] text-center">{title}</h2>
              <NavButton label={view === "month" ? "Mês seguinte" : "Ano seguinte"} onClick={() => move(1)}>
                <ChevronRight className="size-[18px]" aria-hidden="true" />
              </NavButton>
            </div>
            <SegmentedControl
              label="Escala"
              value={view}
              onChange={setView}
              options={[{ value: "month", label: "Mês" }, { value: "year", label: "Ano" }]}
            />
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3">
            <StatTile value={String(stats.total)} label={`provas ${scope}`} />
            <StatTile value={`${stats.weekendPct}%`} label="ao fim de semana" />
            <StatTile value={String(stats.days)} label="dias com provas" />
            <StatTile
              value={stats.busiest ? (view === "month"
                ? `${WEEKDAYS_SHORT[weekdayIndex(stats.busiest.day)]} ${Number(stats.busiest.day.slice(8))}`
                : formatShortDate(stats.busiest.day)) : "—"}
              label={stats.busiest ? `dia mais cheio (${pluralProvas(stats.busiest.count)})` : "dia mais cheio"}
            />
          </div>

          {view === "month" ? (
            <section aria-label="Calendário do mês" className="bg-surface border border-border rounded-2xl p-3 sm:p-5 flex flex-col gap-3">
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {WEEKDAYS_SHORT.map(w => (
                  <div key={w} className="text-xs font-semibold tracking-[0.06em] uppercase text-muted-foreground px-1 sm:px-2 py-1">{w}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {monthCells(year, month).map((day, i) => {
                  if (!day) return <div key={i} aria-hidden="true" className="min-h-16 sm:min-h-[84px]" />
                  const count = byDay.get(day)?.length ?? 0
                  const holiday = holidays.get(day)
                  const isSelected = selected.has(day)
                  const isToday = day === today
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      aria-pressed={isSelected}
                      aria-label={`${dayLabel(day)}: ${pluralProvas(count)}${holiday ? `, feriado: ${holiday}` : ""}`}
                      className={cn(
                        "min-h-16 sm:min-h-[84px] rounded-[10px] border border-border p-1.5 sm:px-2.5 sm:py-2 flex flex-col justify-between items-stretch text-left text-foreground",
                        heatClass(count),
                        isSelected && "shadow-[inset_0_0_0_2px_var(--inverse)]"
                      )}
                    >
                      <span className="flex flex-wrap items-center justify-between gap-1">
                        <span className={cn("text-sm", isToday || isSelected ? "font-bold" : "font-medium", day < today && "text-muted-foreground")}>
                          {Number(day.slice(8))}
                        </span>
                        {isToday && <span className="hidden sm:inline text-[11px] font-bold text-inverse-foreground bg-inverse px-1.5 rounded">Hoje</span>}
                        {holiday && <span title={holiday} className="hidden sm:inline text-[11px] font-semibold text-holiday bg-holiday-soft px-1.5 rounded">Feriado</span>}
                      </span>
                      {count > 0 && (
                        <span className="flex flex-col leading-[1.1]">
                          <span className="font-display text-lg sm:text-[22px] font-bold">{count}</span>
                          <span className="hidden sm:inline text-xs text-fg-2">{count === 1 ? "prova" : "provas"}</span>
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              <Legend holidays={monthHolidays} />
            </section>
          ) : (
            <section aria-label="Calendário do ano" className="flex flex-col gap-4">
              <div className="grid grid-cols-1 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4 gap-3">
                {Array.from({ length: 12 }, (_, m) => {
                  const total = computeStats(byDay, `${year}-${String(m + 1).padStart(2, "0")}`).total
                  return (
                    <div key={m} className="bg-surface border border-border rounded-2xl p-4 flex flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={() => { setCursor({ year, month: m }); setView("month") }}
                        className="flex items-baseline justify-between text-left hover:text-brand-fg"
                      >
                        <span className="font-display text-lg font-semibold">{capitalize(MONTHS_LONG[m])}</span>
                        <span className="text-[13px] text-muted-foreground">{pluralProvas(total)}</span>
                      </button>
                      <div className="grid grid-cols-7 gap-1">
                        {WEEKDAYS_SHORT.map(w => <span key={w} className="text-[11px] font-medium text-muted-foreground text-center pb-0.5">{w}</span>)}
                        {monthCells(year, m).map((day, i) => {
                          if (!day) return <span key={i} aria-hidden="true" />
                          const count = byDay.get(day)?.length ?? 0
                          const holiday = holidays.get(day)
                          const isSelected = selected.has(day)
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => toggleDay(day)}
                              aria-pressed={isSelected}
                              title={`${formatShortDate(day)}: ${pluralProvas(count)}${holiday ? ` · ${holiday}` : ""}`}
                              aria-label={`${dayLabel(day)}: ${pluralProvas(count)}${holiday ? `, feriado: ${holiday}` : ""}`}
                              className={cn(
                                "relative h-14 rounded-md border px-1 py-0.5 flex flex-col items-start justify-between text-left",
                                heatClass(count),
                                day === today ? "border-brand" : "border-border",
                                day < today && "text-muted-foreground",
                                isSelected && "shadow-[inset_0_0_0_2px_var(--inverse)]"
                              )}
                            >
                              <span className="text-xs font-medium">{Number(day.slice(8))}</span>
                              {count > 0 && <span className="text-sm font-bold leading-none pb-0.5">{count}</span>}
                              {holiday && <span className="absolute top-1 right-1 size-1.5 rounded-full bg-holiday" aria-hidden="true" />}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="bg-surface border border-border rounded-2xl px-5 py-3">
                <Legend holidays={[]} yearView />
              </div>
            </section>
          )}

          <section ref={listTop} aria-live="polite" className="flex flex-col gap-9 pt-2 scroll-mt-6">
            {selected.size === 0 ? (
              <p className="m-0 p-5 rounded-2xl border border-dashed border-border-strong text-sm text-muted-foreground">
                Selecione um ou mais dias no calendário para ver as provas.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm text-muted-foreground">
                    {selected.size === 1 ? "1 dia selecionado" : `${selected.size} dias selecionados`} · {pluralProvas(selectedCount)}
                  </span>
                  <button type="button" onClick={() => setSelected(new Set())} className="min-h-11 text-sm font-medium text-brand-fg hover:underline">
                    Limpar seleção
                  </button>
                </div>
                {selectedCount === 0 && (
                  <p className="m-0 p-5 rounded-2xl bg-surface border border-border text-sm text-fg-2">Sem provas nos dias selecionados.</p>
                )}
                {pageGroups.map(group => (
                  <EventDayGroup
                    key={group.day}
                    group={group}
                    today={today}
                    dayTotal={byDay.get(group.day)?.length}
                    distanceKm={event => distanceToEvent(event, filters)}
                  />
                ))}
                {totalPages > 1 && (
                  <div className="flex flex-col items-center gap-3">
                    <Pagination page={page} totalPages={totalPages} onChange={changePage} />
                    <span className="text-[13px] text-muted-foreground">Página {page} de {totalPages}</span>
                  </div>
                )}
              </>
            )}
          </section>
        </main>
      </div>
    </PageLayout>
  )
}

function NavButton({ label, onClick, children }: { label: string, onClick: () => void, children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick}
      className="size-11 rounded-[10px] border border-border-strong bg-surface text-foreground flex items-center justify-center hover:bg-subtle">
      {children}
    </button>
  )
}

function StatTile({ value, label }: { value: string, label: string }) {
  return (
    <div className="bg-surface border border-border rounded-[14px] px-5 py-4">
      <div className="font-display text-[28px] font-bold">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  )
}

function Legend({ holidays, yearView }: { holidays: { date: string, name: string }[], yearView?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-[13px] text-fg-2">
      <span className="font-semibold">Provas por dia</span>
      {[...HEAT].reverse().map(h => (
        <span key={h.label} className="flex items-center gap-1.5">
          <span className={cn("size-3.5 rounded border border-border", h.className)} aria-hidden="true" />
          {h.label}
        </span>
      ))}
      {yearView && (
        <>
          <span className="flex items-center gap-1.5">
            <span className="size-3.5 rounded border border-brand" aria-hidden="true" />
            Hoje
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-holiday" aria-hidden="true" />
            Feriado
          </span>
        </>
      )}
      {holidays.map(h => (
        <span key={h.date} className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-holiday bg-holiday-soft px-1.5 rounded">Feriado</span>
          {formatShortDate(h.date)} · {h.name}
        </span>
      ))}
    </div>
  )
}
