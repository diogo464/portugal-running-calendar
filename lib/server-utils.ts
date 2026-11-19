import { readFile } from 'fs/promises'
import { join } from 'path'
import { Event } from './types'
import { District, validateDistrictsFile } from './district-types'
import { getSiteName } from './site-config'
import { distanceLabel } from './event-utils'

let DISTRICTS: District[] = [];

export const FULL_EVENTS_PATH = join(process.cwd(), '.generated/events.json')

let EVENTS: Event[] | null = null

/**
 * All events with full details, written by scripts/build-data.ts.
 */
export async function getAllEvents(): Promise<Event[]> {
  if (!EVENTS) EVENTS = JSON.parse(await readFile(FULL_EVENTS_PATH, 'utf-8')) as Event[]
  return EVENTS
}

/**
 * Server-side utility to read a single event by slug
 */
export async function getEventBySlug(slug: string): Promise<Event | null> {
  const events = await getAllEvents();
  return events.find(event => event.slug === slug) || null;
}

/**
 * Server-side utility to get upcoming events (events with future dates)
 */
export async function getUpcomingEvents(): Promise<Event[]> {
  const now = new Date();
  const events = await getAllEvents();
  return events.filter(e => new Date(e.date) > now);
}

export async function getUpcomingEventsN(n: number): Promise<Event[]> {
  const upcoming = await getUpcomingEvents();
  return upcoming.slice(0, n);
}

/**
 * Generate SEO-optimized title for event pages
 */
export function generateEventTitle(event: Event): string {
  const location = event.location.locality ?? event.location.name ?? 'Portugal'
  const siteName = getSiteName()
  return siteName ? `${event.name} - ${location} | ${siteName}` : `${event.name} - ${location}`
}

/**
 * Meta description: date, place and distances first, then the source summary.
 */
export function generateEventDescription(event: Event): string {
  const place = event.location.locality ?? event.location.name ?? event.location.region
  const distances = [...new Set(event.subevents.map(distanceLabel).filter((d): d is string => d !== null))]
  const facts = [
    formatPortugueseDate(event.date),
    place,
    distances.length ? distances.join(', ') : null,
  ].filter(Boolean).join(' · ')
  const summary = event.description_short ?? plainText(event.description).split('\n')[0] ?? ''
  return truncate(`${facts}. ${summary}`.trim(), 160)
}

function plainText(html: string): string {
  return html.replace(/<\/p>\s*<p>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  return cut.slice(0, cut.lastIndexOf(' ') > max * 0.6 ? cut.lastIndexOf(' ') : cut.length).replace(/[\s,.;:–-]+$/, '') + '…'
}

/**
 * Format date in Portuguese
 */
function formatPortugueseDate(dateString: string): string {
  const [y, m, d] = dateString.split('-').map(Number)
  return new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(y, m - 1, d))
}

/**
 * Server-side utility to read districts data
 */
export async function getAllDistricts(): Promise<District[]> {
  if (DISTRICTS.length !== 0) {
    return DISTRICTS;
  }

  try {
    const districtsPath = join(process.cwd(), 'public', 'districts.json');
    const rawData = await readFile(districtsPath, 'utf-8');
    const districtsData = validateDistrictsFile(JSON.parse(rawData));

    // Convert the object to an array of districts
    const districtsArray = Object.values(districtsData);
    DISTRICTS = districtsArray;

    return districtsArray;
  } catch (error) {
    console.error('Failed to load districts:', error);
    throw new Error('Failed to load districts data');
  }
}
