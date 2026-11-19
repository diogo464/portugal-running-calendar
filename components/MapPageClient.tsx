'use client'

import { useState, useMemo, useEffect, useRef } from 'react'
import { EventSummary } from '@/lib/types'
import { useFilterContext } from '@/hooks/useFilterContext'
import { useToday } from '@/hooks/useToday'
import { useEvents } from '@/hooks/useEvents'
import { DistrictMap } from '@/components/DistrictMap'
import { MapFilters } from '@/components/MapFilters'
import { EventRow } from '@/components/EventRow'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { PageLayout } from '@/components/PageLayout'
import { DistrictOption } from '@/components/ListFiltersPanel'
import { useBreakpoint } from '@/hooks/useBreakpoint'
import { pluralProvas } from '@/lib/event-utils'
import { PAGE_SIZE, pageCount, Pagination } from '@/components/Pagination'

interface MapPageClientProps {
  initialEvents: EventSummary[]
  districts: DistrictOption[]
}

export function MapPageClient({ initialEvents, districts }: MapPageClientProps) {
  const { getFilters, setFilters } = useFilterContext()
  const today = useToday()
  const { events: allEvents, loading } = useEvents()
  // Prerendered HTML carries the first upcoming events; the rest load from events.json.
  const events = useMemo(
    () => loading || !today ? initialEvents : allEvents.filter(e => (e.date_end ?? e.date) >= today),
    [loading, today, initialEvents, allEvents]
  )
  const filters = getFilters('mapa')
  const selectedDistricts = filters.selectedDistricts
  const { isMobile } = useBreakpoint()
  const [page, setPage] = useState(1)
  const listTop = useRef<HTMLDivElement>(null)

  const districtNames = useMemo(() => {
    const names: Record<number, string> = {}
    districts.forEach(district => { names[district.code] = district.name })
    return names
  }, [districts])

  const handleDistrictSelect = (districtCode: number) => {
    const newSelectedDistricts = selectedDistricts.includes(districtCode)
      ? selectedDistricts.filter(d => d !== districtCode)
      : [...selectedDistricts, districtCode]
    setFilters('mapa', { ...filters, selectedDistricts: newSelectedDistricts })
  }

  const filteredEvents = useMemo(() => {
    return events.filter(event => {
      const eventTypeMatch = filters.eventCategories.length === 0 ||
        event.categories.some(category => filters.eventCategories.includes(category))

      let dateMatch = true
      if (filters.dateRange !== 'anytime' && event.date) {
        const eventDate = new Date(event.date)
        const now = new Date()

        switch (filters.dateRange) {
          case 'next_week':
            const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
            dateMatch = eventDate >= now && eventDate <= nextWeek
            break
          case 'next_month':
            const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, now.getDate())
            dateMatch = eventDate >= now && eventDate <= nextMonth
            break
          case 'next_3_months':
            const next3Months = new Date(now.getFullYear(), now.getMonth() + 3, now.getDate())
            dateMatch = eventDate >= now && eventDate <= next3Months
            break
          case 'next_6_months':
            const next6Months = new Date(now.getFullYear(), now.getMonth() + 6, now.getDate())
            dateMatch = eventDate >= now && eventDate <= next6Months
            break
        }
      }

      const districtMatch = filters.selectedDistricts.length === 0 ||
        (event.district_code !== null && filters.selectedDistricts.includes(event.district_code))

      return eventTypeMatch && dateMatch && districtMatch
    })
  }, [events, filters])

  useEffect(() => setPage(1), [filters])

  const totalPages = pageCount(filteredEvents.length)
  const changePage = (next: number) => {
    setPage(next)
    listTop.current?.scrollIntoView({ block: 'start' })
  }

  const results = (
    <div ref={listTop} className="flex flex-col gap-3 scroll-mt-6">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 font-display text-xl font-semibold">
          {selectedDistricts.length === 0 ? 'Todas as provas' : selectedDistricts.map(d => districtNames[d]).join(', ')}
        </h2>
        <span className="text-sm text-muted-foreground">{pluralProvas(filteredEvents.length)}</span>
      </div>
      {filteredEvents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(event => (
        <EventRow key={event.id} event={event} today={today} showDate />
      ))}
      {totalPages > 1 && (
        <div className="flex flex-col items-center gap-3 pt-2">
          <Pagination page={page} totalPages={totalPages} onChange={changePage} />
          <span className="text-[13px] text-muted-foreground">Página {page} de {totalPages}</span>
        </div>
      )}
    </div>
  )

  const filtersPanel = (
    <MapFilters
      filters={filters}
      onFiltersChange={next => setFilters('mapa', next)}
      districtNames={districtNames}
    />
  )

  if (isMobile) {
    return (
      <PageLayout>
        <h1 className="sr-only">Mapa de provas de corrida por distrito</h1>
        <div className="px-4 py-6 flex flex-col gap-4">
          <div className="bg-surface border border-border rounded-2xl p-5">{filtersPanel}</div>
          <DistrictMap
            selectedDistricts={selectedDistricts}
            onDistrictSelect={handleDistrictSelect}
            className="h-72 w-full rounded-2xl overflow-hidden border border-border"
          />
          {results}
        </div>
      </PageLayout>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-background text-foreground">
      <Header />
      <h1 className="sr-only">Mapa de provas de corrida por distrito</h1>
      <div className="flex-1 min-h-0 flex">
        <aside aria-label="Filtros" className="w-80 shrink-0 border-r border-border bg-surface overflow-y-auto p-6">
          {filtersPanel}
        </aside>
        <div className="w-[45%] border-r border-border">
          <DistrictMap
            selectedDistricts={selectedDistricts}
            onDistrictSelect={handleDistrictSelect}
            className="h-full w-full"
          />
        </div>
        <main className="flex-1 min-w-0 overflow-y-auto p-6">
          {results}
        </main>
      </div>
      <Footer />
    </div>
  )
}
