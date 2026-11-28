import { z } from 'zod/v4'

function invertRecord<K extends string, V extends string>(
  obj: Record<K, V>
): Record<V, K> {
  return Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [v, k])
  ) as Record<V, K>;
}

export enum EventCategory {
  Run = "run",
  Walk = "walk",
  Trail = "trail",
  Kids = "kids",
  SaintSilvester = "saint-silvester",
  D10K = "10k",
  D15K = "15k",
  HalfMarathon = "half-marathon",
  Marathon = "marathon",
}

export const EventCategories: Array<EventCategory> = Object.values(EventCategory);

export const EventCategoryDisplayName: Record<EventCategory, string> = {
  [EventCategory.Run]: "Corrida",
  [EventCategory.Walk]: "Caminhada",
  [EventCategory.Trail]: "Trail",
  [EventCategory.Kids]: "Kids",
  [EventCategory.SaintSilvester]: "São Silvestre",
  [EventCategory.D10K]: "10K",
  [EventCategory.D15K]: "Entre 10K e 21K",
  [EventCategory.HalfMarathon]: "Meia Maratona",
  [EventCategory.Marathon]: "Maratona",
}

export const EventCategoryDisplayNameLookup = invertRecord(EventCategoryDisplayName);

export function EventCategoryFromString(value: string): EventCategory {
  return z.enum(EventCategory).parse(value)
}

export function EventCategoryToDisplayName(category: EventCategory): string {
  return EventCategoryDisplayName[category]
}

export function EventCategoryFromDisplayName(name: string): EventCategory {
  return EventCategoryDisplayNameLookup[name]
}

export enum EventCircuit {
  ATRP = "atrp",
  Majors = "majors",
  RiosTrailTrophy = "rios-trail-trophy",
  SuperHalfs = "super-halfs",
  EstrelasDePortugal = "estrelas-de-portugal",
  TrofeuAtletismoAlmada = "trofeu-atletismo-almada",
  TrofeuAlmada = "trofeu-almada",
  AtletismoBarreiro = "atletismo-barreiro",
  MadeiraTrail = "circuit-madeira-trail",
  QuatroEstacoes = "quatro-estacoes",
  EstradaCoimbra = "circuito-estrada-coimbra-adac",
  TrailAlgarve = "circuito-trail-algarve-aaalg",
  TrailBaixoAlentejo = "circuito-trail-baixo-alentejo-aabeja",
  TrailBraga = "circuito-trail-braga-aab",
  TrailBraganca = "circuito-trail-braganca-aabr",
  TrailCasteloBranco = "circuito-trail-castelo-branco-aacb",
  TrailCoimbra = "circuito-trail-coimbra-adac",
  TrailEvora = "circuito-trail-evora-aae",
  TrailLeiria = "circuito-trail-leiria-adal",
  TrailPortalegre = "circuito-trail-portalegre-aadp",
  TrailSantarem = "circuito-trail-santarem-aas",
  TrailSaoMiguel = "circuito-trail-sao-miguel-aasm",
  TrailVilaReal = "circuito-trail-vila-real-aavr",
  PortoTrailSeries = "porto-trail-series-aap",
  TacaTrailViana = "taca-trail-viana-aavc",
  AtletismoCascais = "trofeu-de-atletismo-de-cascais",
  AtletismoOeiras = "trofeu-de-atletismo-de-oeiras",
  AtletismoSeixal = "trofeu-de-atletismo-do-seixal",
  SintraACorrer = "trofeu-sintra-a-correr",
  TrailTerrasDeAgueda = "trofeu-trail-terras-de-agueda",
}

export const EventCircuits: Array<EventCircuit> = Object.values(EventCircuit);

export const EventCircuitDisplayName: Record<EventCircuit, string> = {
  [EventCircuit.ATRP]: "ATRP",
  [EventCircuit.Majors]: "Majors",
  [EventCircuit.RiosTrailTrophy]: "Rios Trail Trophy",
  [EventCircuit.SuperHalfs]: "Super Halfs",
  [EventCircuit.EstrelasDePortugal]: "Estrelas de Portugal",
  [EventCircuit.TrofeuAtletismoAlmada]: "Troféu Atletismo Almada",
  [EventCircuit.TrofeuAlmada]: "Troféu Almada",
  [EventCircuit.AtletismoBarreiro]: "Atletismo Barreiro",
  [EventCircuit.MadeiraTrail]: "Circuit Madeira Trail",
  [EventCircuit.QuatroEstacoes]: "4 Estações",
  [EventCircuit.EstradaCoimbra]: "Circuito Distrital de Provas de Estrada de Coimbra",
  [EventCircuit.TrailAlgarve]: "Circuito de Trail do Algarve (AAALG)",
  [EventCircuit.TrailBaixoAlentejo]: "Circuito de Trail do Baixo Alentejo",
  [EventCircuit.TrailBraga]: "Circuito Regional de Trail de Braga",
  [EventCircuit.TrailBraganca]: "Campeonato e Taça de Trail de Bragança",
  [EventCircuit.TrailCasteloBranco]: "Calendário e Campeonato de Trail de Castelo Branco",
  [EventCircuit.TrailCoimbra]: "Circuito Distrital de Trail de Coimbra",
  [EventCircuit.TrailEvora]: "Circuito Regional de Trail de Évora",
  [EventCircuit.TrailLeiria]: "Circuito de Trail de Leiria (ADAL)",
  [EventCircuit.TrailPortalegre]: "Circuito Distrital de Trail de Portalegre",
  [EventCircuit.TrailSantarem]: "Circuito Regional de Trail de Santarém",
  [EventCircuit.TrailSaoMiguel]: "Circuito de Trail de São Miguel (AASM)",
  [EventCircuit.TrailVilaReal]: "Circuito Regional de Trail de Vila Real",
  [EventCircuit.PortoTrailSeries]: "Porto Trail Series (AAP)",
  [EventCircuit.TacaTrailViana]: "Taça de Trail de Viana do Castelo",
  [EventCircuit.AtletismoCascais]: "Troféu de Atletismo de Cascais",
  [EventCircuit.AtletismoOeiras]: "Troféu de Atletismo de Oeiras",
  [EventCircuit.AtletismoSeixal]: "Troféu de Atletismo do Seixal (TAS)",
  [EventCircuit.SintraACorrer]: "Troféu «Sintra a Correr»",
  [EventCircuit.TrailTerrasDeAgueda]: "Troféu de Trail Terras de Águeda",
}

export const EventCircuitDisplayNameLookup = invertRecord(EventCircuitDisplayName);

export function EventCircuitFromString(value: string): EventCircuit {
  return z.enum(EventCircuit).parse(value)
}

export function EventCircuitToDisplayName(circuit: EventCircuit): string {
  return EventCircuitDisplayName[circuit]
}

export function EventCircuitFromDisplayName(name: string): EventCircuit {
  return EventCircuitDisplayNameLookup[name]
}

export const CoordinatesSchema = z.object({
  lat: z.number(),
  lon: z.number()
})

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Must be YYYY-MM-DD format")

export const PricePhaseSchema = z.object({
  name: z.string().nullable(),
  // Source text, e.g. "22,00 €" or "10.00 € + 1 bem alimentar"
  price: z.string(),
  // Inclusive last day
  until: isoDate.nullable(),
  // Exclusive first day, unless after_inclusive
  after: isoDate.nullable(),
  after_inclusive: z.boolean(),
})

export const SubeventSchema = z.object({
  name: z.string(),
  date: isoDate.nullable(),
  date_end: isoDate.nullable(),
  time: z.string().nullable(),
  times: z.array(z.string()),
  // Free-text start when the source has no HH:MM time, e.g. "Vários horários"
  start_note: z.string().nullable(),
  // Short facts such as "2432m D+"
  notes: z.array(z.string()),
  pricing: z.array(PricePhaseSchema),
})

export const FaqEntrySchema = z.object({
  question: z.string(),
  answer: z.string(),
})

export const EventLocationSchema = z.object({
  name: z.string().nullable(),
  street_address: z.string().nullable(),
  locality: z.string().nullable(),
  region: z.string().nullable(),
  country: z.string().nullable(),
})

export const EventSchema = z.object({
  id: z.number(),
  slug: z.string(),
  name: z.string().min(1, "Event name is required"),
  date: isoDate,
  date_end: isoDate.nullable(),
  lastmod: z.string(),
  categories: z.array(z.enum(EventCategory)),
  circuits: z.array(z.enum(EventCircuit)),
  images: z.array(z.string()),
  // Escaped HTML paragraphs
  description: z.string(),
  description_short: z.string().nullable(),
  organizer: z.string().nullable(),
  location: EventLocationSchema,
  coordinates: CoordinatesSchema.nullable(),
  district_code: z.number().nullable(),
  terrain_profile: z.string().nullable(),
  surface_type: z.string().nullable(),
  logistics_support: z.string().nullable(),
  source_url: z.string(),
  event_url: z.string().nullable(),
  registration_url: z.string().nullable(),
  results_url: z.string().nullable(),
  regulations_url: z.string().nullable(),
  subevents: z.array(SubeventSchema),
  faq: z.array(FaqEntrySchema),
})

export const EventsArraySchema = z.array(EventSchema)

// What list pages download: everything except the detail-page-only fields.
export const EventSummarySchema = EventSchema.omit({
  description: true,
  terrain_profile: true,
  surface_type: true,
  logistics_support: true,
  results_url: true,
  regulations_url: true,
  images: true,
  circuits: true,
  lastmod: true,
  source_url: true,
  faq: true,
})
export const EventSummariesSchema = z.array(EventSummarySchema)

export function toEventSummary(event: Event): EventSummary {
  return EventSummarySchema.parse(event)
}

export type Event = z.infer<typeof EventSchema>
export type EventSummary = z.infer<typeof EventSummarySchema>
export type Subevent = z.infer<typeof SubeventSchema>
export type PricePhase = z.infer<typeof PricePhaseSchema>
export type EventLocation = z.infer<typeof EventLocationSchema>
export type Coordinates = z.infer<typeof CoordinatesSchema>

export type GeolocationPermission = 'prompt' | 'granted' | 'denied'

export type DateRange = 'anytime' | 'next_week' | 'next_month' | 'next_3_months' | 'next_6_months'

export const DateRangeLabel: Record<DateRange, string> = {
  anytime: "Qualquer altura",
  next_week: "Próxima semana",
  next_month: "Próximo mês",
  next_3_months: "Próximos 3 meses",
  next_6_months: "Próximos 6 meses",
}

export const DistanceCategories: EventCategory[] = [
  EventCategory.D10K,
  EventCategory.D15K,
  EventCategory.HalfMarathon,
  EventCategory.Marathon,
]

export const TypeCategories: EventCategory[] = [
  EventCategory.Run,
  EventCategory.Trail,
  EventCategory.Walk,
  EventCategory.Kids,
  EventCategory.SaintSilvester,
]

export const DistanceFilterLabel: Partial<Record<EventCategory, string>> = {
  [EventCategory.D10K]: "10 km",
  [EventCategory.D15K]: "10–21 km",
  [EventCategory.HalfMarathon]: "Meia maratona",
  [EventCategory.Marathon]: "Maratona",
}


export interface ListFilters {
  search: string
  datePreset: DateRange
  distances: EventCategory[]
  types: EventCategory[]
  district: number | null
  // Max distance from proximityCenter, null = any
  proximityKm: number | null
  proximityCenter: Coordinates | null
  openOnly: boolean
}

export interface MapFilters {
  eventCategories: EventCategory[]
  dateRange: DateRange
  selectedDistricts: number[]
}
