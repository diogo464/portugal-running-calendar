export const dynamic = 'force-static'

import { MetadataRoute } from 'next'
import { getAllEvents } from '@/lib/server-utils'
import { getSiteUrl } from '@/lib/utils'

function lastModified(value: string): Date | undefined {
  const date = new Date(value)
  return value && !Number.isNaN(date.getTime()) ? date : undefined
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl()
  const events = await getAllEvents()
  const newest = events.map(e => lastModified(e.lastmod)).filter((d): d is Date => !!d)
    .reduce<Date | undefined>((a, b) => (!a || b > a ? b : a), undefined)

  return [
    { url: baseUrl, lastModified: newest },
    { url: `${baseUrl}/calendar`, lastModified: newest },
    { url: `${baseUrl}/map`, lastModified: newest },
    ...events.map(event => ({
      url: `${baseUrl}/event/${event.slug}`,
      lastModified: lastModified(event.lastmod),
    })),
  ]
}
