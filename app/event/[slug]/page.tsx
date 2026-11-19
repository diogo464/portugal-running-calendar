export const dynamicParams = false;

import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import { EventDetailView } from '@/components/EventDetailView'
import { getEventBySlug, generateEventTitle, generateEventDescription, getAllEvents, getAllDistricts } from '@/lib/server-utils'
import { Event, toEventSummary } from '@/lib/types'
import { formatDateKey, getSiteUrl } from '@/lib/utils'
import { daysBetween, eventEnd } from '@/lib/event-utils'
import { breadcrumbJsonLd, eventJsonLd, faqJsonLd } from '@/lib/structured-data'

interface EventDetailProps {
  params: Promise<{ slug: string }>
}

const RELATED_COUNT = 5

export async function generateMetadata({ params }: EventDetailProps): Promise<Metadata> {
  const { slug } = await params
  const event = await getEventBySlug(slug)
  if (!event) return {}

  const title = generateEventTitle(event)
  const description = generateEventDescription(event)
  const canonicalUrl = `${getSiteUrl()}/event/${event.slug}`
  const images = event.images.length > 0 ? [{ url: event.images[0], alt: event.name }] : ['/og-default.png']

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: { title, description, url: canonicalUrl, type: 'website', images },
    twitter: { card: 'summary_large_image', title, description, images },
    robots: { index: true, follow: true, googleBot: { 'max-image-preview': 'large', 'max-snippet': -1 } },
  }
}

// Upcoming races in the same district, nearest in date first; otherwise the next races anywhere.
async function relatedEvents(event: Event, today: string): Promise<Event[]> {
  const upcoming = (await getAllEvents()).filter(e => e.id !== event.id && eventEnd(e) >= today)
  const sameDistrict = event.district_code === null ? [] : upcoming.filter(e => e.district_code === event.district_code)
  const pool = sameDistrict.length > 0 ? sameDistrict : upcoming
  const distance = (e: Event) => Math.abs(daysBetween(event.date < today ? today : event.date, e.date))
  return [...pool].sort((a, b) => distance(a) - distance(b) || a.date.localeCompare(b.date)).slice(0, RELATED_COUNT)
    .sort((a, b) => a.date.localeCompare(b.date))
}

export default async function EventDetail({ params }: EventDetailProps) {
  const { slug } = await params
  const event = await getEventBySlug(slug)
  if (!event) notFound()

  // The site is rebuilt from fresh data, so the build date stands in for "today" in prerendered output.
  const buildDate = formatDateKey(new Date())
  const districts = await getAllDistricts()
  const districtName = districts.find(d => d.code === event.district_code)?.name ?? null
  const related = await relatedEvents(event, buildDate)
  const sameDistrict = districtName !== null && related.some(e => e.district_code === event.district_code)
  const siteUrl = getSiteUrl()

  const jsonLd = [
    eventJsonLd(event, buildDate),
    breadcrumbJsonLd([
      { name: 'Provas de corrida', url: siteUrl },
      { name: event.name, url: `${siteUrl}/event/${event.slug}` },
    ]),
    faqJsonLd(event),
  ].filter(Boolean)

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <EventDetailView
        event={event}
        districtName={districtName}
        related={related.map(toEventSummary)}
        relatedTitle={sameDistrict ? `Mais provas em ${districtName}` : 'Próximas provas'}
      />
    </>
  )
}

export async function generateStaticParams() {
  const events = await getAllEvents()
  return events.map(e => ({ slug: e.slug }))
}
