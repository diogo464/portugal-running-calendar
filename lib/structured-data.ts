import { Event, Subevent } from './types'
import { firstStart, parsePriceAmount, registrationLink, subeventPricing, subeventStarts } from './event-utils'
import { getSiteUrl } from './utils'

const AZORES_DISTRICT = 20

function timeZone(event: Event): string | null {
  if (event.location.country && event.location.country !== 'PT') return null
  return event.district_code === AZORES_DISTRICT ? 'Atlantic/Azores' : 'Europe/Lisbon'
}

// "2026-11-29T10:00:00+00:00" in the event's own time zone, or the bare date when unknown.
export function zonedDateTime(date: string, time: string | null | undefined, zone: string | null): string {
  if (!time || !zone) return date
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const name = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
    .formatToParts(new Date(Date.UTC(y, m - 1, d, hh, mm)))
    .find(p => p.type === 'timeZoneName')?.value ?? 'GMT'
  const offset = name === 'GMT' ? '+00:00' : name.slice(3)
  return `${date}T${time}:00${offset}`
}

function absolute(path: string): string {
  return path.startsWith('http') ? path : `${getSiteUrl()}${path}`
}

function place(event: Event) {
  const { name, street_address, locality, region, country } = event.location
  return {
    '@type': 'Place',
    name: name ?? street_address ?? locality ?? region ?? 'Portugal',
    address: {
      '@type': 'PostalAddress',
      streetAddress: street_address ?? undefined,
      addressLocality: locality ?? undefined,
      addressRegion: region ?? undefined,
      addressCountry: country ?? 'PT',
    },
    geo: event.coordinates
      ? { '@type': 'GeoCoordinates', latitude: event.coordinates.lat, longitude: event.coordinates.lon }
      : undefined,
  }
}

// Prices are taken from the phase that applies on the build date.
function offer(event: Event, subevent: Subevent, today: string, pageUrl: string) {
  const { current } = subeventPricing(subevent, today)
  const price = current ? parsePriceAmount(current.price) : null
  if (!current || price === null) return null
  return {
    '@type': 'Offer',
    name: subevent.name,
    price: price.toFixed(2),
    priceCurrency: 'EUR',
    url: registrationLink(event) ?? pageUrl,
    availability: 'https://schema.org/InStock',
    validThrough: current.until ?? undefined,
  }
}

export function eventJsonLd(event: Event, today: string) {
  const pageUrl = `${getSiteUrl()}/event/${event.slug}`
  const zone = timeZone(event)
  const start = firstStart(event)
  const offers = event.subevents.map(s => offer(event, s, today, pageUrl)).filter(Boolean)

  return {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    name: event.name,
    description: event.description_short ?? undefined,
    url: pageUrl,
    startDate: zonedDateTime(event.date, start?.time, zone),
    endDate: event.date_end ?? event.date,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    sport: 'Running',
    location: place(event),
    image: event.images.length ? event.images.map(absolute) : [absolute('/og-default.png')],
    organizer: event.organizer
      ? { '@type': 'Organization', name: event.organizer, url: event.event_url ?? undefined }
      : undefined,
    offers: offers.length ? offers : undefined,
    subEvent: event.subevents.length > 1
      ? event.subevents.map(s => ({
          '@type': 'SportsEvent',
          name: s.name,
          startDate: zonedDateTime(s.date ?? event.date, subeventStarts(s)[0], zone),
          location: place(event),
        }))
      : undefined,
  }
}

export function faqJsonLd(event: Event) {
  if (event.faq.length === 0) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: event.faq.map(entry => ({
      '@type': 'Question',
      name: entry.question,
      acceptedAnswer: { '@type': 'Answer', text: entry.answer },
    })),
  }
}

export function breadcrumbJsonLd(items: { name: string, url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: item.url })),
  }
}
