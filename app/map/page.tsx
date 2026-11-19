import { Metadata } from 'next'
import { MapPageClient } from '@/components/MapPageClient'
import { getUpcomingEventsN, getAllDistricts } from '@/lib/server-utils'
import { toEventSummary } from '@/lib/types'
import { getSiteUrl } from '@/lib/utils'
import { getSiteConfig } from '@/lib/site-config'

const siteConfig = getSiteConfig()

export const metadata: Metadata = {
  title: siteConfig.name ? `Mapa de Eventos | ${siteConfig.name}` : 'Mapa de Eventos',
  description: 'Explore eventos de corrida em Portugal através do mapa interativo. Filtre por distrito, distância e período.',
  keywords: 'mapa, corrida, running, eventos, Portugal, distritos',
  authors: siteConfig.name ? [{ name: siteConfig.name }] : undefined,
  creator: siteConfig.name || undefined,
  publisher: siteConfig.name || undefined,
  alternates: {
    canonical: `${getSiteUrl()}/map`
  },
  openGraph: {
    title: siteConfig.name ? `Mapa de Eventos | ${siteConfig.name}` : 'Mapa de Eventos',
    description: 'Explore eventos de corrida em Portugal através do mapa interativo.',
    url: `${getSiteUrl()}/map`,
    siteName: siteConfig.name || undefined,
    type: 'website',
    locale: 'pt_PT',
    images: ['/og-default.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default async function MapPage() {
  const [initialEvents, districts] = await Promise.all([
    getUpcomingEventsN(12),
    getAllDistricts() // Load districts data server-side
  ])
  
  return <MapPageClient
      initialEvents={initialEvents.map(toEventSummary)}
      districts={districts.map(({ code, name }) => ({ code, name }))}
    />
}
