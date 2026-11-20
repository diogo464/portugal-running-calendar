import { createHash } from 'crypto'
import { readFile, readdir, writeFile } from 'fs/promises'
import { basename, extname, join } from 'path'
import { z } from 'zod/v4'
import { Coordinates, Event, EventSchema, EventCategory, EventCircuit, EventLocation } from '../lib/types'

const httpUrl = z.string().url().refine(value => /^https?:\/\//.test(value), 'Expected HTTP(S) URL')
const optionalText = z.string().nullable().optional()
// Link fields are checked individually in adaptHtmlEvent so one bad link doesn't fail the build.
const optionalUrl = z.string().nullable().optional()
const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/

const pricePhaseSchema = z.object({
  name: z.string().nullable(),
  price: z.string().min(1),
  until: z.iso.date().nullable().optional(),
  after: z.iso.date().nullable().optional(),
  after_inclusive: z.boolean().optional(),
})

const subeventSchema = z.object({
  name: z.string().min(1),
  date: z.iso.date().nullable(),
  date_end: z.iso.date().nullable().optional(),
  // Usually HH:MM, but the source also publishes free text such as "Vários horários".
  time: z.string().min(1).nullable(),
  times: z.array(z.string().min(1)).optional(),
  schedule_notes: z.array(z.string()).optional(),
  pricing: z.array(pricePhaseSchema),
})

const faqSchema = z.object({ question: z.string().min(1), answer: z.string().min(1) })

const sourceSchema = z.object({
  id: z.number().int().positive(),
  slug: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/),
  title: z.string().min(1),
  url: httpUrl,
  date: z.iso.date(),
  date_end: z.iso.date().nullable().optional(),
  categories: z.array(z.enum(EventCategory)),
  circuits: z.array(z.enum(EventCircuit)),
  description: optionalText,
  short_description: optionalText,
  organizer: optionalText,
  modified_at: optionalText,
  terrain_profile: optionalText,
  surface_type: optionalText,
  logistics_support: optionalText,
  event_url: optionalUrl,
  registration_url: optionalUrl,
  results_url: optionalUrl,
  regulations_url: optionalUrl,
  coordinates: z.union([
    z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }),
    z.literal('unknown'),
  ]).nullable().optional(),
  location: z.object({ name: optionalText, street_address: optionalText, locality: optionalText,
    region: optionalText, country: optionalText }).nullable().optional(),
  subevents: z.array(subeventSchema).optional(),
  faq: z.array(faqSchema).optional(),
})

// An invalid or non-HTTP(S) link is dropped with a warning; it is never published.
function safeUrl(value: string | null | undefined, field: string, slug: string): string | null {
  if (!value) return null
  if (httpUrl.safeParse(value).success) return value
  console.warn(`  ⚠ ${slug}: ignoring invalid ${field} ${JSON.stringify(value)}`)
  return null
}

function splitStarts(time: string | null, times: string[]) {
  const isClock = (t: string) => CLOCK_TIME.test(t)
  const text = [time, ...times].filter((t): t is string => !!t && !isClock(t))
  return {
    time: time && isClock(time) ? time : null,
    times: times.filter(isClock),
    // Free-text starts ("Vários horários") are kept verbatim for display.
    note: text.length ? text.join(' · ') : null,
  }
}

export interface DistrictShape {
  code: number
  name: string
  geo_shape: unknown
}

type Ring = [number, number][]
type Geometry =
  | { type: 'Polygon', coordinates: Ring[] }
  | { type: 'MultiPolygon', coordinates: Ring[][] }
  | { type: 'GeometryCollection', geometries: Geometry[] }

function ringContains(ring: Ring, x: number, y: number): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j]
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

// Even-odd over all rings, so holes are excluded.
function polygonContains(rings: Ring[], x: number, y: number): boolean {
  return rings.reduce((inside, ring) => ringContains(ring, x, y) ? !inside : inside, false)
}

export function geometryContains(geometry: Geometry, point: Coordinates): boolean {
  switch (geometry.type) {
    case 'Polygon': return polygonContains(geometry.coordinates, point.lon, point.lat)
    case 'MultiPolygon': return geometry.coordinates.some(rings => polygonContains(rings, point.lon, point.lat))
    case 'GeometryCollection': return geometry.geometries.some(g => geometryContains(g, point))
    default: throw new Error(`Unsupported district geometry ${(geometry as { type: string }).type}`)
  }
}

const normalizeName = (value: string) =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

// Island names used as regions, mapped to the autonomous region's district name.
const ISLANDS: Record<string, string> = {
  'madeira': 'madeira', 'porto santo': 'madeira',
  'sao miguel': 'acores', 'santa maria': 'acores', 'terceira': 'acores', 'graciosa': 'acores', 'sao jorge': 'acores',
  'pico': 'acores', 'faial': 'acores', 'flores': 'acores', 'corvo': 'acores',
}

function districtByName(name: string, districts: DistrictShape[]): number | null {
  const normalized = normalizeName(name)
  const island = normalized.match(/^ilha (?:da |de |do )?(.+)$/)
  const target = island ? ISLANDS[island[1]] ?? island[1] : normalized
  return districts.find(d => normalizeName(d.name) === target)?.code ?? null
}

// Published region first, then geocoded coordinates, then a district named in the location text.
export function resolveDistrict(location: EventLocation, coordinates: Coordinates | null,
  districts: DistrictShape[]): number | null {
  if (location.country && location.country !== 'PT') return null
  if (location.region) {
    const match = districtByName(location.region, districts)
    if (match !== null) return match
  }
  if (coordinates) {
    const match = districts.find(d => geometryContains(d.geo_shape as Geometry, coordinates))
    if (match) return match.code
  }
  // Older pages only publish "Locality, District" or "Locality (District)" in the name.
  const parts = [location.name, location.street_address]
    .flatMap(text => (text ?? '').split(/[,()]/).map(part => part.trim()).filter(Boolean))
    .reverse()
  for (const part of parts) {
    const match = districtByName(part, districts)
    if (match !== null) return match
  }
  return null
}

export function descriptionHtml(value: string | null | undefined): string {
  if (!value) return ''
  const escape = (text: string) => text.replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
  return value.split(/\n\s*\n/).map(paragraph => `<p>${escape(paragraph).replace(/\n/g, '<br>')}</p>`).join('\n')
}

export function adaptHtmlEvent(raw: unknown, images: string[], lastmod?: string | null,
  districts: DistrictShape[] = []): Event {
  const data = sourceSchema.parse(raw)
  const modified = lastmod?.trim() || data.modified_at || ''
  if (modified && (!/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(modified) || Number.isNaN(Date.parse(modified)))) {
    throw new Error(`Invalid modification timestamp for ${data.slug}`)
  }
  if (modified && !z.iso.date().safeParse(modified.slice(0, 10)).success) {
    throw new Error(`Invalid modification calendar date for ${data.slug}`)
  }
  const coordinates = data.coordinates && data.coordinates !== 'unknown'
    ? { lat: data.coordinates.latitude, lon: data.coordinates.longitude } : null
  const location: EventLocation = {
    name: data.location?.name ?? null,
    street_address: data.location?.street_address ?? null,
    locality: data.location?.locality ?? null,
    region: data.location?.region ?? null,
    country: data.location?.country ?? null,
  }
  // The source only publishes an explicit endDate, so race days outside it widen the event.
  const days = [data.date, data.date_end, ...(data.subevents ?? []).flatMap(s => [s.date, s.date_end])]
    .filter((day): day is string => !!day).sort()
  const start = days[0]
  const end = days[days.length - 1]
  return EventSchema.parse({
    id: data.id, slug: data.slug, name: data.title,
    date: start, date_end: end > start ? end : data.date_end ?? null,
    lastmod: modified, categories: data.categories, circuits: data.circuits, images,
    description: descriptionHtml(data.description), description_short: data.short_description ?? null,
    organizer: data.organizer ?? null,
    location, coordinates, district_code: resolveDistrict(location, coordinates, districts),
    terrain_profile: data.terrain_profile ?? null,
    surface_type: data.surface_type ?? null,
    logistics_support: data.logistics_support ?? null,
    source_url: data.url,
    event_url: safeUrl(data.event_url, 'event_url', data.slug),
    registration_url: safeUrl(data.registration_url, 'registration_url', data.slug),
    results_url: safeUrl(data.results_url, 'results_url', data.slug),
    regulations_url: safeUrl(data.regulations_url, 'regulations_url', data.slug),
    faq: data.faq ?? [],
    subevents: (data.subevents ?? []).map(s => {
      const starts = splitStarts(s.time, s.times ?? [])
      return {
        name: s.name,
        date: s.date,
        date_end: s.date_end ?? null,
        time: starts.time,
        times: starts.times,
        start_note: starts.note,
        notes: s.schedule_notes ?? [],
        pricing: s.pricing.map(p => ({
          name: p.name,
          price: p.price,
          until: p.until ?? null,
          after: p.after ?? null,
          after_inclusive: p.after_inclusive ?? false,
        })),
      }
    }),
  })
}

export async function readOptional(path: string): Promise<string | null> {
  try { return await readFile(path, 'utf8') } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export async function readEventInput(directory: string): Promise<unknown> {
  const content = await readOptional(join(directory, 'data.json'))
  if (content !== null) return JSON.parse(content)
  const entries = await readdir(directory, { withFileTypes: true })
  // Archived/raw input is not a published event. A stamp/other artifacts without
  // metadata, however, indicate an incomplete or damaged output and must fail.
  if (entries.length === 1 && entries[0].name === 'page.html' && entries[0].isFile()) return undefined
  throw new Error(`Missing data.json in event output ${directory}`)
}

async function copyImage(path: string, outputDirectory: string): Promise<string> {
  const bytes = await readFile(path)
  const filename = `${createHash('sha256').update(bytes).digest('hex')}${extname(path).toLowerCase()}`
  const output = join(outputDirectory, filename)
  try { await writeFile(output, bytes, { flag: 'wx' }) } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    if (!(await readFile(output)).equals(bytes)) throw new Error(`Corrupt existing image ${output}`)
  }
  return `/image/${filename}`
}

export async function processHtmlEvent(directory: string, raw: unknown, imageOutput: string,
  districts: DistrictShape[] = []): Promise<Event> {
  // Validate before creating any output. Keep HTTP 404/PDF-rejection JSON out of media.
  const metadata = adaptHtmlEvent(raw, [], await readOptional(join(directory, 'lastmod')), districts)
  if (metadata.slug !== basename(directory)) throw new Error(`Event slug does not match ${directory}`)
  const files = (await readdir(directory, { withFileTypes: true }))
    .filter(entry => entry.isFile() && /^(cover|image-\d{3,})\.(jpg|jpeg|png|webp|gif)$/i.test(entry.name))
    .map(entry => entry.name).sort()
  const stems = new Set<string>()
  for (const name of files) {
    const stem = name.slice(0, -extname(name).length)
    if (stems.has(stem)) throw new Error(`Ambiguous image ${directory}/${stem}`)
    stems.add(stem)
  }
  const images = []
  for (const file of files) images.push(await copyImage(join(directory, file), imageOutput))
  return { ...metadata, images }
}
