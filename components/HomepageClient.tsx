'use client'

import { useEffect, useMemo, useRef, useState } from "react"
import { EventSummary, ListFilters } from "@/lib/types"
import { countActiveFilters, distanceToEvent, filterListEvents, pluralProvas, sortByDate } from "@/lib/event-utils"
import { useEvents } from "@/hooks/useEvents"
import { useToday } from "@/hooks/useToday"
import { useFilterLocation } from "@/hooks/useFilterLocation"
import { defaultListFilters, useFilterContext } from "@/hooks/useFilterContext"
import { PageLayout } from "@/components/PageLayout"
import { EventDayGroup, groupByDay } from "@/components/EventDayGroup"
import { PAGE_SIZE, pageCount, Pagination } from "@/components/Pagination"
import { DistrictOption, ListFiltersPanel } from "@/components/ListFiltersPanel"

interface HomepageClientProps {
  initialEvents: EventSummary[]
  districts: DistrictOption[]
}


export function HomepageClient({ initialEvents, districts }: HomepageClientProps) {
  const today = useToday()
  const { events: allEvents, loading } = useEvents()
  const { getFilters, setFilters } = useFilterContext()
  const filters = getFilters('lista')
  const setList = (next: ListFilters) => setFilters('lista', next)
  const location = useFilterLocation(filters, setList)

  const [page, setPage] = useState(1)
  const listTop = useRef<HTMLElement>(null)

  useEffect(() => setPage(1), [filters])

  const events = loading ? initialEvents : allEvents

  const results = useMemo(
    () => today ? sortByDate(filterListEvents(events, filters, today)) : events,
    [events, filters, today]
  )

  const totalPages = pageCount(results.length)
  const pageEvents = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const dayTotals = useMemo(() => {
    const totals = new Map<string, number>()
    for (const event of results) totals.set(event.date, (totals.get(event.date) ?? 0) + 1)
    return totals
  }, [results])

  const changePage = (next: number) => {
    setPage(next)
    listTop.current?.scrollIntoView({ block: "start" })
  }

  const clearFilters = () => {
    location.reset()
    setList(defaultListFilters)
  }

  return (
    <PageLayout>
      <h1 className="sr-only">Provas de corrida em Portugal</h1>

      <div className="mx-auto max-w-[1260px] px-4 sm:px-6 pt-8 pb-12 flex flex-wrap gap-8 items-start">
        <ListFiltersPanel
          filters={filters}
          onChange={setList}
          onClear={clearFilters}
          districts={districts}
          activeCount={countActiveFilters(filters)}
          location={location}
        />

        <main ref={listTop} className="flex-[999_1_560px] min-w-0 flex flex-col gap-9 scroll-mt-6">
          {today && results.length === 0 && !loading && (
            <div className="bg-surface border border-border rounded-2xl p-8 flex flex-col items-start gap-3">
              <h2 className="m-0 font-display text-xl font-semibold">Nenhuma prova encontrada</h2>
              <p className="m-0 text-muted-foreground">Experimente alargar o período ou remover alguns filtros.</p>
              <button type="button" onClick={clearFilters} className="min-h-11 px-4 rounded-[10px] bg-inverse text-inverse-foreground text-sm font-semibold">
                Limpar filtros
              </button>
            </div>
          )}

          {groupByDay(pageEvents).map(group => (
            <EventDayGroup
              key={group.day}
              group={group}
              today={today}
              dayTotal={dayTotals.get(group.day)}
              distanceKm={event => distanceToEvent(event, filters)}
            />
          ))}

          {results.length > 0 && (
            <div className="flex flex-col items-center gap-3 pt-2">
              <Pagination page={page} totalPages={totalPages} onChange={changePage} />
              <span className="text-[13px] text-muted-foreground">
                {totalPages > 1 && `Página ${page} de ${totalPages} · `}
                {pluralProvas(results.length)} no total
              </span>
            </div>
          )}
        </main>
      </div>
    </PageLayout>
  )
}

