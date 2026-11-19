'use client'

import { ReactNode, useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import {
  Building2, CalendarDays, CalendarPlus, ChevronDown, ChevronLeft, Clock, ExternalLink, FileText, Globe, Heart,
  MapPin, TrendingUp, Trophy,
} from "lucide-react"
import { DistanceCategories, Event, EventSummary, EventCategoryToDisplayName, EventCircuitToDisplayName, PricePhase, Subevent } from "@/lib/types"
import {
  addDays, daysBetween, distanceLabel, eventAddress, eventPlace, formatDayRange, eventEnd, eventIcs, firstStart, formatLongDate, formatPhasePrice,
  formatShortDate, isMultiDay, mainCategoryLabel, PhaseStatus, registrationLink, registrationStatus, relativeDays,
  subeventPricing, subeventStarts, typeLabels,
} from "@/lib/event-utils"
import { cn, getEventUrl, getSiteUrl } from "@/lib/utils"
import { useToday } from "@/hooks/useToday"
import { useSavedEvents } from "@/hooks/useSavedEvents"
import { PageLayout } from "@/components/PageLayout"
import { DistanceChip, TypeChip } from "@/components/Chips"

const EventLocationMap = dynamic(() => import("./EventLocationMap"), {
  ssr: false,
  loading: () => <div className="h-[280px] w-full bg-subtle" />,
})

interface EventDetailViewProps {
  event: Event
  districtName: string | null
  related: EventSummary[]
  relatedTitle: string
}

// Mounts children shortly before they scroll into view, so heavy widgets don't load up front.
function WhenVisible({ children, placeholder }: { children: ReactNode, placeholder: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.disconnect()
      }
    }, { rootMargin: "400px" })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return <div ref={ref}>{visible ? children : placeholder}</div>
}

const sectionTitle = "m-0 font-display text-[26px] font-semibold"
const card = "bg-surface border border-border rounded-2xl"
const eyebrow = "text-xs font-semibold tracking-[0.06em] uppercase text-muted-foreground"

function phaseWindow(phase: PricePhase): string {
  if (phase.after && phase.until) {
    const start = phase.after_inclusive ? phase.after : addDays(phase.after, 1)
    return `${formatShortDate(start)} – ${formatShortDate(phase.until)}`
  }
  if (phase.until) return `até ${formatShortDate(phase.until)}`
  if (phase.after) return phase.after_inclusive ? `desde ${formatShortDate(phase.after)}` : `após ${formatShortDate(phase.after)}`
  return ""
}

function phaseStart(phase: PricePhase, previous: PricePhase | null): string | null {
  if (phase.after) return phase.after_inclusive ? phase.after : addDays(phase.after, 1)
  if (previous?.until) return addDays(previous.until, 1)
  return null
}

function startsLabel(subevent: Subevent): string | null {
  const starts = subeventStarts(subevent)
  if (starts.length === 0) return subevent.start_note ? `Partida: ${subevent.start_note}` : null
  return starts.length === 1 ? `Partida às ${starts[0]}` : `Partidas: ${starts.join(", ")}`
}

const phaseStyles: Record<PhaseStatus, string> = {
  current: "bg-brand-soft border-2 border-brand",
  past: "bg-subtle border border-subtle",
  future: "bg-surface border border-border",
  other: "bg-surface border border-border",
}

function SubeventCard({ subevent, eventDate, today }: { subevent: Subevent, eventDate: string, today: string | null }) {
  const { phases, current, next } = subeventPricing(subevent, today)
  const distance = distanceLabel(subevent)
  const starts = startsLabel(subevent)
  const nextStart = next ? phaseStart(next, current) : null

  return (
    <article className={cn(card, "px-5 sm:px-6 py-[22px] flex flex-col gap-[18px]")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-[18px] min-w-0">
          {distance && (
            <div className="min-w-[88px] h-16 px-3 rounded-xl bg-inverse text-inverse-foreground flex items-center justify-center font-display text-2xl font-bold whitespace-nowrap">
              {distance}
            </div>
          )}
          <div className="flex flex-col gap-0.5 min-w-0">
            <h3 className="m-0 font-display text-xl font-semibold">{subevent.name}</h3>
            {subevent.date && subevent.date !== eventDate && (
              <span className="text-sm text-fg-2">{formatLongDate(subevent.date)}</span>
            )}
            {starts && (
              <span className="flex items-center gap-1.5 text-sm text-fg-2">
                <Clock className="size-[15px]" aria-hidden="true" />
                {starts}
              </span>
            )}
            {subevent.notes.length > 0 && (
              <span className="text-sm text-muted-foreground">{subevent.notes.join(" · ")}</span>
            )}
          </div>
        </div>
        {current && (
          <div className="flex flex-col items-start sm:items-end">
            <span className="text-xs text-muted-foreground">Preço atual{current.name && ` · ${current.name}`}</span>
            <span className="font-display text-[30px] font-bold leading-tight">{formatPhasePrice(current)}</span>
            <span className="text-[13px] text-brand-fg font-semibold">
              {next ? `${formatPhasePrice(next)}${nextStart ? ` a partir de ${formatShortDate(nextStart)}` : " a seguir"}` : "Último preço"}
            </span>
          </div>
        )}
      </div>
      {phases.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-1.5">
          {phases.map(({ phase, status }, i) => {
            const parsed = formatPhasePrice(phase) !== phase.price
            const note = parsed ? phase.price.replace(/^[^(+]*/, "").trim() : ""
            return (
              <div key={i} className={cn("px-3 py-2.5 rounded-[10px] flex flex-col gap-0.5", phaseStyles[status])}>
                <span className={cn("text-xs font-semibold", status === "current" ? "text-brand-fg" : status === "past" ? "text-muted-foreground" : "text-fg-2")}>
                  {phase.name ?? "Inscrição"}{status === "current" && " · atual"}
                </span>
                <span className={cn(
                  "font-display font-bold",
                  parsed ? "text-lg" : "text-sm",
                  status === "past" ? "text-muted-foreground line-through" : "text-foreground"
                )}>
                  {formatPhasePrice(phase)}
                </span>
                {note && <span className="text-xs text-muted-foreground">{note}</span>}
                <span className="text-xs text-muted-foreground">{phaseWindow(phase)}</span>
              </div>
            )
          })}
        </div>
      )}
    </article>
  )
}

function downloadIcs(event: Event) {
  const blob = new Blob([eventIcs(event, `${getSiteUrl()}/event/${event.slug}`)], { type: "text/calendar;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `${event.slug}.ics`
  a.click()
  URL.revokeObjectURL(url)
}

export function EventDetailView({ event, districtName, related, relatedTitle }: EventDetailViewProps) {
  const today = useToday()
  const { isSaved, toggleSave } = useSavedEvents()
  const saved = isSaved(event.id)
  const [imageIndex, setImageIndex] = useState(0)

  const status = registrationStatus(event, today)
  const link = registrationLink(event)
  const start = firstStart(event)
  const end = eventEnd(event)
  const daysLeft = today ? daysBetween(today, event.date) : null
  const finished = today !== null && end < today

  const distances = [...new Set(event.subevents.map(distanceLabel).filter((d): d is string => d !== null))]
  const distanceChips = distances.length > 0
    ? distances
    : event.categories.filter(c => DistanceCategories.includes(c)).map(EventCategoryToDisplayName)
  const tags = [...typeLabels(event), ...event.circuits.map(EventCircuitToDisplayName)]

  const facts = [
    { label: "Terreno", value: event.terrain_profile },
    { label: "Piso", value: event.surface_type },
    { label: "Primeira partida", value: start ? `${start.time} · ${start.name}` : null },
    { label: "Logística & apoio", value: event.logistics_support },
  ].filter((f): f is { label: string, value: string } => !!f.value)

  const schedule = event.subevents
    .flatMap(s => subeventStarts(s).map(time => ({ date: s.date ?? event.date, time, label: s.name })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
  const scheduleDays = [...new Set(schedule.map(s => s.date))]

  const priced = event.subevents.map(s => ({ subevent: s, pricing: subeventPricing(s, today) }))
  const rise = today ? priced
    .filter(p => p.pricing.current?.until && p.pricing.next)
    .map(p => ({ ...p, on: addDays(p.pricing.current!.until!, 1) }))
    .filter(p => daysBetween(today, p.on) <= 14)
    .sort((a, b) => a.on.localeCompare(b.on))[0] : undefined

  const dateLabel = isMultiDay(event)
    ? `${formatLongDate(event.date)} – ${formatLongDate(end, true)}`
    : formatLongDate(event.date, true)
  const breadcrumb = [districtName ?? event.location.region, mainCategoryLabel(event)].filter(Boolean)
  const mapsUrl = event.coordinates
    ? `https://www.google.com/maps/search/?api=1&query=${event.coordinates.lat},${event.coordinates.lon}`
    : null
  const updated = event.lastmod ? formatShortDate(event.lastmod.slice(0, 10)) + " " + event.lastmod.slice(0, 4) : null

  return (
    <PageLayout>
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 pt-6 pb-16 flex flex-col gap-7">
        <nav aria-label="Caminho" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Link href="/" className="flex items-center gap-1.5 min-h-11 text-foreground font-medium no-underline hover:underline">
            <ChevronLeft className="size-4" aria-hidden="true" />
            Todas as provas
          </Link>
          {breadcrumb.map(item => (
            <span key={item} className="flex items-center gap-2"><span aria-hidden="true">/</span>{item}</span>
          ))}
        </nav>

        <section className="flex flex-col gap-3.5">
          {(distanceChips.length > 0 || tags.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {distanceChips.map(d => <DistanceChip key={d}>{d}</DistanceChip>)}
              {tags.map(t => <TypeChip key={t}>{t}</TypeChip>)}
            </div>
          )}
          <h1 className="m-0 font-display text-[34px] sm:text-[48px] leading-[1.05] font-bold tracking-[-0.015em] max-w-[900px]">{event.name}</h1>
          {event.description_short && <p className="m-0 text-lg text-fg-2 max-w-[760px]">{event.description_short}</p>}
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-[15px] pt-1">
            <span className="flex items-center gap-2"><CalendarDays className="size-[18px] text-brand-fg" aria-hidden="true" />{dateLabel}</span>
            <span className="flex items-center gap-2"><MapPin className="size-[18px] text-brand-fg" aria-hidden="true" />{eventAddress(event)}</span>
            {event.organizer && (
              <span className="flex items-center gap-2"><Building2 className="size-[18px] text-brand-fg" aria-hidden="true" />Organização: {event.organizer}</span>
            )}
          </div>
        </section>

        <div className="flex flex-wrap gap-8 items-start">
          <main className="flex-[999_1_620px] min-w-0 flex flex-col gap-7">
            {event.images.length > 0 && (
              <div className="flex flex-col gap-2.5">
                <div className="aspect-video rounded-2xl bg-subtle overflow-hidden flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={event.images[imageIndex]} alt={`Cartaz de ${event.name}`} fetchPriority="high" decoding="async" className="h-full w-full object-contain" />
                </div>
                {event.images.length > 1 && (
                  <div className="flex gap-2.5 overflow-x-auto">
                    {event.images.map((image, i) => (
                      <button
                        key={image}
                        type="button"
                        onClick={() => setImageIndex(i)}
                        aria-label={`Ver imagem ${i + 1}`}
                        aria-pressed={i === imageIndex}
                        className={cn("shrink-0 w-[120px] h-[72px] rounded-[10px] overflow-hidden bg-subtle p-0",
                          i === imageIndex ? "border-2 border-inverse" : "border border-border-strong")}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {facts.length > 0 && (
              <section className={cn(card, "overflow-hidden")}>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] -mr-px -mb-px">
                {facts.map(f => (
                  <div key={f.label} className="px-5 py-[18px] flex flex-col gap-1 border-r border-b border-border">
                    <span className={eyebrow}>{f.label}</span>
                    <span className="font-semibold">{f.value}</span>
                  </div>
                ))}
                </div>
              </section>
            )}

            {event.subevents.length > 0 && (
              <section className="flex flex-col gap-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className={sectionTitle}>{event.subevents.some(s => s.pricing.length) ? "Provas e preços" : "Provas"}</h2>
                  {today && event.subevents.some(s => s.pricing.length) && (
                    <span className="text-sm text-muted-foreground">Preços por fase de inscrição · hoje, {formatShortDate(today)}</span>
                  )}
                </div>
                {event.subevents.map((subevent, i) => (
                  <SubeventCard key={i} subevent={subevent} eventDate={event.date} today={today} />
                ))}
              </section>
            )}

            {schedule.length > 1 && (
              <section className={cn(card, "p-6 flex flex-col gap-[18px]")}>
                <h2 className={sectionTitle}>Programa</h2>
                <div className="flex flex-wrap gap-x-10 gap-y-6">
                  {scheduleDays.map(day => (
                    <div key={day} className="flex-[1_1_320px] flex flex-col">
                      <span className={cn(eyebrow, "pb-1.5")}>{formatLongDate(day)}</span>
                      {schedule.filter(s => s.date === day).map((item, i) => (
                        <div key={i} className="flex gap-4 items-center py-2.5 border-b border-subtle">
                          <span className="flex-[0_0_56px] font-display font-bold text-[17px]">{item.time}</span>
                          <span className="size-2.5 rounded-full bg-inverse shrink-0" aria-hidden="true" />
                          <span className="font-medium">{item.label}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {event.description && (
              <section className="flex flex-col gap-3 max-w-[720px]">
                <h2 className={sectionTitle}>Sobre a prova</h2>
                <div className="prose-event text-fg-2" dangerouslySetInnerHTML={{ __html: event.description }} />
              </section>
            )}

            {event.coordinates && (
              <section className={cn(card, "overflow-hidden")}>
                <WhenVisible placeholder={<div className="h-[280px] w-full bg-subtle" />}>
                  <EventLocationMap coordinates={event.coordinates} label={eventAddress(event)} />
                </WhenVisible>
                <div className="px-6 py-[18px] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col">
                    <strong className="font-semibold">{event.location.street_address ?? event.location.name ?? eventAddress(event)}</strong>
                    <span className="text-sm text-muted-foreground">
                      {[...new Set([event.location.locality, districtName ?? event.location.region].filter(Boolean))].join(" · ")}
                    </span>
                  </div>
                  {mapsUrl && (
                    <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-2 min-h-11 px-3.5 rounded-[10px] border border-border-strong text-foreground text-sm font-medium no-underline hover:bg-subtle">
                      Abrir no mapa
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </section>
            )}
            {related.length > 0 && (
              <section className="flex flex-col gap-3">
                <h2 className={sectionTitle}>{relatedTitle}</h2>
                <ul className={cn(card, "m-0 p-0 list-none divide-y divide-subtle")}>
                  {related.map(other => (
                    <li key={other.id}>
                      <Link href={getEventUrl(other)} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3.5 text-foreground no-underline hover:text-brand-fg">
                        <span className="font-semibold">{other.name}</span>
                        <span className="text-sm text-muted-foreground">{formatDayRange(other.date, other.date_end)} · {eventPlace(other)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {event.faq.length > 0 && (
              <section className="flex flex-col gap-3">
                <h2 className={sectionTitle}>Perguntas frequentes</h2>
                <div className={cn(card, "divide-y divide-subtle")}>
                  {event.faq.map((entry, i) => (
                    <details key={i} className="group px-5 sm:px-6">
                      <summary className="flex items-center justify-between gap-4 min-h-[52px] py-3 font-semibold cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                        {entry.question}
                        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                      </summary>
                      <p className="m-0 pb-4 text-fg-2">{entry.answer}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </main>

          <aside className="flex-[1_1_320px] max-w-full flex flex-col gap-4 lg:sticky lg:top-6">
            <div className={cn(card, "p-6 flex flex-col gap-[18px] shadow-[0_8px_24px_rgba(24,24,27,0.06)]")}>
              <div className="flex items-center justify-between gap-3 min-h-[54px]">
                {daysLeft !== null && (
                  finished ? (
                    <span className="font-display text-[28px] font-bold leading-none">Terminou</span>
                  ) : daysLeft > 1 ? (
                    <div className="flex flex-col">
                      <span className="text-[13px] text-muted-foreground">Faltam</span>
                      <span className="font-display text-[34px] font-bold leading-none whitespace-nowrap">{daysLeft} dias</span>
                    </div>
                  ) : (
                    <span className="font-display text-[34px] font-bold leading-none">{daysLeft <= 0 ? "Hoje" : "Amanhã"}</span>
                  )
                )}
                {status === "open" && (
                  <span className="text-[13px] font-semibold text-success bg-success-soft px-2.5 py-1 rounded-full">Inscrições abertas</span>
                )}
                {status === "closed" && !finished && (
                  <span className="text-[13px] font-semibold text-muted-foreground bg-subtle px-2.5 py-1 rounded-full">Inscrições fechadas</span>
                )}
              </div>

              {priced.some(p => p.pricing.current) && (
                <div className="flex flex-col border-t border-subtle">
                  {priced.filter(p => p.pricing.current).map(({ subevent, pricing }, i) => (
                    <div key={i} className="flex justify-between items-center gap-3 py-2.5 border-b border-subtle">
                      <span className="flex flex-col min-w-0">
                        <span className="font-semibold truncate">{subevent.name}</span>
                        <span className="text-[13px] text-muted-foreground">
                          {[distanceLabel(subevent), subeventStarts(subevent)[0]].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="font-display text-xl font-bold whitespace-nowrap">{formatPhasePrice(pricing.current!)}</span>
                    </div>
                  ))}
                </div>
              )}

              {rise && today && (
                <div className="flex gap-2.5 items-start px-3.5 py-3 rounded-xl bg-brand-soft text-brand-fg text-sm">
                  <TrendingUp className="size-[18px] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold">Os preços sobem {relativeDays(rise.on, today).toLowerCase()}.</strong>{" "}
                    A partir de {formatShortDate(rise.on)}: {rise.subevent.name}, {formatPhasePrice(rise.pricing.next!)}.
                  </span>
                </div>
              )}

              {link && status !== "closed" && (
                <a href={link} target="_blank" rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 min-h-[52px] rounded-xl bg-brand text-white text-base font-semibold no-underline hover:opacity-90">
                  {event.registration_url ? "Inscrever-se" : "Site oficial"}
                  <ExternalLink className="size-4" aria-hidden="true" />
                </a>
              )}
              <div className="flex gap-2">
                <button type="button" onClick={() => toggleSave(event.id)} aria-pressed={saved}
                  className="flex-1 min-h-11 rounded-[10px] border border-border-strong bg-surface text-sm font-medium flex items-center justify-center gap-2 hover:bg-subtle">
                  <Heart className={cn("size-4", saved && "fill-brand text-brand")} aria-hidden="true" />
                  {saved ? "Guardado" : "Guardar"}
                </button>
                <button type="button" onClick={() => downloadIcs(event)}
                  className="flex-1 min-h-11 rounded-[10px] border border-border-strong bg-surface text-sm font-medium flex items-center justify-center gap-2 hover:bg-subtle">
                  <CalendarPlus className="size-4" aria-hidden="true" />
                  Calendário
                </button>
              </div>
            </div>

            {(event.regulations_url || event.event_url || event.results_url || !finished) && (
              <div className={cn(card, "px-6 py-2 flex flex-col")}>
                {event.regulations_url && (
                  <SidebarLink href={event.regulations_url} icon={<FileText className="size-[18px]" aria-hidden="true" />} label="Regulamento" />
                )}
                {event.event_url && (
                  <SidebarLink href={event.event_url} icon={<Globe className="size-[18px]" aria-hidden="true" />} label="Site oficial" />
                )}
                {event.results_url ? (
                  <SidebarLink href={event.results_url} icon={<Trophy className="size-[18px]" aria-hidden="true" />} label="Resultados" />
                ) : !finished && (
                  <div className="flex items-center gap-3 min-h-[52px] text-muted-foreground">
                    <Trophy className="size-[18px]" aria-hidden="true" />
                    <span className="flex-1 font-medium">Resultados</span>
                    <span className="text-[13px]">Após a prova</span>
                  </div>
                )}
              </div>
            )}

            <p className="m-0 px-1 text-[13px] text-muted-foreground">
              Fonte: <a href={event.source_url} target="_blank" rel="noopener noreferrer" className="text-brand-fg hover:underline">portugalrunning.com</a>
              {updated && <> · Informação atualizada a {updated}</>}. Confirme sempre os detalhes no site oficial.
            </p>
          </aside>
        </div>
      </div>
    </PageLayout>
  )
}

function SidebarLink({ href, icon, label }: { href: string, icon: React.ReactNode, label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="flex items-center gap-3 min-h-[52px] text-foreground no-underline border-b border-subtle last:border-b-0 hover:text-brand-fg">
      {icon}
      <span className="flex-1 font-medium">{label}</span>
      <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden="true" />
    </a>
  )
}
