'use client'

import Link from "next/link"
import { EventSummary } from "@/lib/types"
import { eventEnd, pluralProvas } from "@/lib/event-utils"
import { useEvents } from "@/hooks/useEvents"
import { useSavedEvents } from "@/hooks/useSavedEvents"
import { useToday } from "@/hooks/useToday"
import { PageLayout } from "@/components/PageLayout"
import { EventRow } from "@/components/EventRow"

export function SavedEventsPage() {
  const today = useToday()
  const { events, loading } = useEvents()
  const { savedEventIds, getSavedEvents, clearAll } = useSavedEvents()
  const saved = getSavedEvents(events).sort((a, b) => a.date.localeCompare(b.date))
  const isPast = (e: EventSummary) => today !== null && eventEnd(e) < today
  const upcoming = saved.filter(e => !isPast(e))
  const past = saved.filter(isPast).reverse()

  const handleClearAll = () => {
    if (window.confirm('Tem a certeza que pretende remover todas as provas guardadas?')) clearAll()
  }

  return (
    <PageLayout>
      <div className="mx-auto max-w-[960px] px-4 sm:px-6 pt-8 sm:pt-10 pb-14 flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <p className="m-0 text-[13px] font-semibold tracking-[0.08em] uppercase text-brand-fg">Guardados</p>
            <h1 className="m-0 font-display text-[32px] sm:text-[40px] leading-[1.1] font-bold tracking-[-0.01em]">
              {savedEventIds.size === 0 ? "Nenhuma prova guardada" : pluralProvas(savedEventIds.size) + (savedEventIds.size === 1 ? " guardada" : " guardadas")}
            </h1>
          </div>
          {saved.length > 0 && (
            <button type="button" onClick={handleClearAll}
              className="min-h-11 px-4 rounded-[10px] border border-border-strong bg-surface text-sm font-medium text-destructive hover:bg-subtle">
              Limpar tudo
            </button>
          )}
        </div>

        {!loading && saved.length === 0 && (
          <div className="bg-surface border border-border rounded-2xl p-8 flex flex-col items-start gap-3">
            <p className="m-0 text-muted-foreground">Toque no coração de uma prova para a guardar aqui. Os guardados ficam apenas neste dispositivo.</p>
            <Link href="/" className="min-h-11 px-4 rounded-[10px] bg-inverse text-inverse-foreground text-sm font-semibold flex items-center no-underline">
              Explorar provas
            </Link>
          </div>
        )}

        {upcoming.length > 0 && (
          <div className="flex flex-col gap-3">
            {upcoming.map(event => <EventRow key={event.id} event={event} today={today} showDate />)}
          </div>
        )}

        {past.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="m-0 pt-4 font-display text-xl font-semibold">Provas passadas</h2>
            {past.map(event => <EventRow key={event.id} event={event} today={today} showDate />)}
          </section>
        )}
      </div>
    </PageLayout>
  )
}
