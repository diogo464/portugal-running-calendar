import { DateRange, EventSummary, EventCategory, EventCategoryToDisplayName, ListFilters, PricePhase, Subevent, TypeCategories } from "./types"
import { calculateDistance, formatDateKey } from "./utils"

// All dates are YYYY-MM-DD calendar days and compare lexicographically.

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, days: number): string {
  const date = parseDateKey(key)
  date.setDate(date.getDate() + days)
  return formatDateKey(date)
}

export function addMonths(key: string, months: number): string {
  const [y, m, d] = key.split("-").map(Number)
  const date = new Date(y, m - 1 + months, 1)
  date.setDate(Math.min(d, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()))
  return formatDateKey(date)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parseDateKey(to).getTime() - parseDateKey(from).getTime()) / 86_400_000)
}

// 0 = Monday … 6 = Sunday
export function weekdayIndex(key: string): number {
  return (parseDateKey(key).getDay() + 6) % 7
}

export const WEEKDAYS_LONG = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"]
export const WEEKDAYS_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]
export const MONTHS_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
export const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

export function formatShortDate(key: string): string {
  const [, m, d] = key.split("-").map(Number)
  return `${d} ${MONTHS_SHORT[m - 1]}`
}

export function formatLongDate(key: string, withYear = false): string {
  const [y, m, d] = key.split("-").map(Number)
  const base = `${WEEKDAYS_LONG[weekdayIndex(key)]}, ${d} de ${MONTHS_LONG[m - 1]}`
  return withYear ? `${base} de ${y}` : base
}

export function formatDayRange(start: string, end: string | null): string {
  if (!end || end === start) return formatShortDate(start)
  const [, sm, sd] = start.split("-").map(Number)
  const [, em, ed] = end.split("-").map(Number)
  return sm === em ? `${sd}–${ed} ${MONTHS_SHORT[em - 1]}` : `${formatShortDate(start)} – ${formatShortDate(end)}`
}

export function relativeDays(key: string, today: string): string {
  const diff = daysBetween(today, key)
  if (diff === 0) return "Hoje"
  if (diff === 1) return "Amanhã"
  if (diff > 1) return `Daqui a ${diff} dias`
  return "Já passou"
}

export function pluralProvas(n: number): string {
  return `${n} ${n === 1 ? "prova" : "provas"}`
}

export function eventEnd(event: EventSummary): string {
  return event.date_end && event.date_end > event.date ? event.date_end : event.date
}

export function isMultiDay(event: EventSummary): boolean {
  return eventEnd(event) !== event.date
}

// Pricing

export type PhaseStatus = "past" | "current" | "future" | "other"

export function phaseExpired(phase: PricePhase, today: string): boolean {
  return phase.until !== null && today > phase.until
}

export function phaseNotStarted(phase: PricePhase, today: string): boolean {
  if (phase.after === null) return false
  return phase.after_inclusive ? today < phase.after : today <= phase.after
}

export interface SubeventPricing {
  phases: { phase: PricePhase, status: PhaseStatus }[]
  current: PricePhase | null
  next: PricePhase | null
}

export function subeventPricing(subevent: Subevent, today: string | null): SubeventPricing {
  if (!today) return { phases: subevent.pricing.map(phase => ({ phase, status: "other" })), current: null, next: null }
  let currentIndex = -1
  const phases = subevent.pricing.map((phase, i) => {
    let status: PhaseStatus
    if (phaseExpired(phase, today)) status = "past"
    else if (phaseNotStarted(phase, today)) status = "future"
    else if (currentIndex === -1) { status = "current"; currentIndex = i }
    else status = "other"
    return { phase, status }
  })
  const current = currentIndex >= 0 ? subevent.pricing[currentIndex] : null
  const next = currentIndex >= 0
    ? phases.slice(currentIndex + 1).find(p => p.status === "future")?.phase ?? null
    : null
  return { phases, current, next }
}

// Leading amount of the source price text, or null when it isn't a plain euro amount.
export function parsePriceAmount(text: string): number | null {
  if (/^\s*gratuit/i.test(text)) return 0
  const match = text.match(/^\s*(\d+)(?:[.,](\d{1,2}))?\s*€/)
  if (!match) return null
  return Number(match[1]) + (match[2] ? Number(match[2].padEnd(2, "0")) / 100 : 0)
}

export function formatEuro(amount: number): string {
  if (amount === 0) return "Grátis"
  return amount % 1 === 0 ? `${amount} €` : `${amount.toFixed(2).replace(".", ",")} €`
}

// Short display of a phase price: the euro amount when parseable, otherwise the source text.
export function formatPhasePrice(phase: PricePhase): string {
  const amount = parsePriceAmount(phase.price)
  return amount === null ? phase.price : formatEuro(amount)
}

export interface FromPrice {
  amount: number
  // First day the cheapest current price stops applying
  risesOn: string | null
}

export function fromPrice(event: EventSummary, today: string | null): FromPrice | null {
  if (!today) return null
  let best: FromPrice | null = null
  for (const subevent of event.subevents) {
    const { current, next } = subeventPricing(subevent, today)
    if (!current) continue
    const amount = parsePriceAmount(current.price)
    if (amount === null) continue
    const nextAmount = next ? parsePriceAmount(next.price) : null
    const risesOn = current.until && nextAmount !== null && nextAmount > amount ? addDays(current.until, 1) : null
    if (!best || amount < best.amount) best = { amount, risesOn }
  }
  return best
}

// Registration

export type RegistrationStatus = "open" | "closed" | "unknown"

export function registrationStatus(event: EventSummary, today: string | null): RegistrationStatus {
  if (!today) return "unknown"
  if (eventEnd(event) < today) return "closed"
  const phases = event.subevents.flatMap(s => s.pricing)
  if (phases.length > 0) {
    if (phases.some(p => !phaseExpired(p, today) && !phaseNotStarted(p, today))) return "open"
    if (phases.some(p => phaseNotStarted(p, today))) return "unknown"
    return "closed"
  }
  return event.registration_url ? "open" : "unknown"
}

export function registrationLink(event: EventSummary): string | null {
  return event.registration_url ?? event.event_url
}

// Subevents

export function subeventStarts(subevent: Subevent): string[] {
  if (subevent.times.length > 0) return subevent.times
  return subevent.time ? [subevent.time] : []
}

export function distanceLabel(subevent: Subevent): string | null {
  const match = subevent.name.match(/(\d+(?:[.,]\d+)?)\s*(km|k|m)\b/i)
  if (!match) return null
  const unit = match[2].toLowerCase() === "m" ? "m" : "km"
  return `${match[1]} ${unit}`
}

export function subeventChip(subevent: Subevent): string {
  const label = distanceLabel(subevent) ?? subevent.name
  const start = subeventStarts(subevent)[0]
  return start ? `${label} · ${start}` : label
}

export function firstStart(event: EventSummary): { time: string, name: string } | null {
  let first: { time: string, name: string } | null = null
  for (const subevent of event.subevents) {
    if (subevent.date && subevent.date !== event.date) continue
    for (const time of subeventStarts(subevent)) {
      if (!first || time < first.time) first = { time, name: subevent.name }
    }
  }
  return first
}

// Display

export function eventPlace(event: EventSummary): string {
  const { name, locality, region } = event.location
  return name ?? locality ?? region ?? "Local por confirmar"
}

export function eventAddress(event: EventSummary): string {
  const { name, street_address, locality } = event.location
  const parts = [street_address ?? name, locality].filter((p): p is string => !!p)
  return [...new Set(parts)].join(", ") || "Local por confirmar"
}

export function typeLabels(event: EventSummary): string[] {
  return event.categories.filter(c => TypeCategories.includes(c)).map(EventCategoryToDisplayName)
}

export function mainCategoryLabel(event: EventSummary): string | null {
  const order = [EventCategory.Marathon, EventCategory.HalfMarathon, EventCategory.D15K, EventCategory.D10K,
    EventCategory.Trail, EventCategory.SaintSilvester, EventCategory.Run, EventCategory.Walk, EventCategory.Kids]
  const main = order.find(c => event.categories.includes(c))
  return main ? EventCategoryToDisplayName(main) : null
}

// Filtering

export interface DateWindow {
  start: string
  end: string | null
}

export function dateWindow(range: DateRange, today: string): DateWindow {
  switch (range) {
    case "next_week": return { start: today, end: addDays(today, 7) }
    case "next_month": return { start: today, end: addMonths(today, 1) }
    case "next_3_months": return { start: today, end: addMonths(today, 3) }
    case "next_6_months": return { start: today, end: addMonths(today, 6) }
    case "anytime":
    default: return { start: today, end: null }
  }
}

export function inWindow(event: EventSummary, window: DateWindow): boolean {
  if (window.end !== null && event.date > window.end) return false
  return eventEnd(event) >= window.start
}

function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
}

export function matchesSearch(event: EventSummary, search: string): boolean {
  const query = normalize(search.trim())
  if (!query) return true
  const haystack = [event.name, event.organizer, event.location.name, event.location.locality, event.location.region]
    .filter(Boolean).join(" ")
  return normalize(haystack).includes(query)
}

export function distanceToEvent(event: EventSummary, filters: Pick<ListFilters, "proximityCenter">): number | null {
  if (!filters.proximityCenter || !event.coordinates) return null
  return calculateDistance(filters.proximityCenter, event.coordinates) / 1000
}

// Every list filter except the period.
export function matchesFilters(event: EventSummary, filters: ListFilters, today: string): boolean {
  if (!matchesSearch(event, filters.search)) return false
  if (filters.distances.length && !filters.distances.some(c => event.categories.includes(c))) return false
  if (filters.types.length && !filters.types.some(c => event.categories.includes(c))) return false
  if (filters.district !== null && event.district_code !== filters.district) return false
  if (filters.openOnly && registrationStatus(event, today) !== "open") return false
  if (filters.proximityCenter && filters.proximityKm !== null) {
    const km = distanceToEvent(event, filters)
    if (km === null || km > filters.proximityKm) return false
  }
  return true
}

export function countActiveFilters(filters: ListFilters): number {
  return [
    filters.search.trim() !== "",
    filters.datePreset !== "anytime",
    filters.distances.length > 0,
    filters.types.length > 0,
    filters.district !== null,
    filters.proximityCenter !== null && filters.proximityKm !== null,
    filters.openOnly,
  ].filter(Boolean).length
}

export function filterListEvents(events: EventSummary[], filters: ListFilters, today: string): EventSummary[] {
  const window = dateWindow(filters.datePreset, today)
  return events.filter(event => inWindow(event, window) && matchesFilters(event, filters, today))
}

export function sortByDate(events: EventSummary[]): EventSummary[] {
  return [...events].sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, "pt"))
}

// iCalendar all-day event for the "add to calendar" button.
export function eventIcs(event: EventSummary, pageUrl: string): string {
  const escape = (text: string) => text.replace(/[\\;,]/g, c => `\\${c}`).replace(/\n/g, "\\n")
  const compact = (key: string) => key.replace(/-/g, "")
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Portugal Run Calendar//PT",
    "BEGIN:VEVENT",
    `UID:${event.id}@portugalruncalendar.com`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`,
    `DTSTART;VALUE=DATE:${compact(event.date)}`,
    `DTEND;VALUE=DATE:${compact(addDays(eventEnd(event), 1))}`,
    `SUMMARY:${escape(event.name)}`,
    `LOCATION:${escape(eventAddress(event))}`,
    `URL:${pageUrl}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
  return lines.join("\r\n")
}
