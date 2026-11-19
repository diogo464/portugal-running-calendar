import { createHash } from 'crypto'
import { readFile, readdir, writeFile } from 'fs/promises'
import { basename, extname, join } from 'path'
import { z } from 'zod/v4'
import { Event, EventSchema, EventCategory, EventCircuit } from '../lib/types'

const httpUrl = z.string().url().refine(value => /^https?:\/\//.test(value), 'Expected HTTP(S) URL')
const optionalText = z.string().nullable().optional()
const sourceSchema = z.object({
  id: z.number().int().positive(),
  slug: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/),
  title: z.string().min(1),
  url: httpUrl,
  date: z.iso.date(),
  categories: z.array(z.enum(EventCategory)),
  circuits: z.array(z.enum(EventCircuit)),
  description: optionalText,
  short_description: optionalText,
  modified_at: optionalText,
  event_url: httpUrl.nullable().optional(),
  coordinates: z.union([
    z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }),
    z.literal('unknown'),
  ]).nullable().optional(),
  location: z.object({ name: optionalText, street_address: optionalText, locality: optionalText,
    region: optionalText, country: optionalText }).nullable().optional(),
})

export function isHtmlEventData(value: unknown): boolean {
  return !!value && typeof value === 'object' &&
    ('date_start' in value || ('title' in value && typeof value.title === 'string'))
}

export function descriptionHtml(value: string | null | undefined): string {
  if (!value) return ''
  const escape = (text: string) => text.replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
  return value.split(/\n\s*\n/).map(paragraph => `<p>${escape(paragraph).replace(/\n/g, '<br>')}</p>`).join('\n')
}

export function adaptHtmlEvent(raw: unknown, images: string[], lastmod?: string | null): Event {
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
  return EventSchema.parse({
    id: data.id, slug: data.slug, name: data.title, date: data.date,
    lastmod: modified, categories: data.categories, circuits: data.circuits,
    location: data.location?.name ?? data.location?.street_address ?? null,
    locality: data.location?.locality ?? null, country: data.location?.country ?? null,
    coordinates, district_code: null, images,
    description: descriptionHtml(data.description), description_short: data.short_description ?? null,
    page: data.event_url ?? data.url,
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

export async function processHtmlEvent(directory: string, raw: unknown, imageOutput: string): Promise<Event> {
  // Validate before creating any output. Keep HTTP 404/PDF-rejection JSON out of media.
  const metadata = adaptHtmlEvent(raw, [], await readOptional(join(directory, 'lastmod')))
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
