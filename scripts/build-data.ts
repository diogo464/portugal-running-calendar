import { writeFile, mkdir, readdir, rm } from 'fs/promises'
import { join } from 'path'
import { Event, toEventSummary } from '../lib/types'
import { FULL_EVENTS_PATH } from '../lib/server-utils'
import { dirname } from 'path'
import { getAllDistricts } from '../lib/server-utils'

import { processHtmlEvent, readEventInput } from './html-event'

function getPortugalRunningDataDir(): string {
  return process.env.PORTUGAL_RUNNING_DATA_DIR || join(process.cwd(), "portugal-running-data");
}

async function processAllEvents(): Promise<Event[]> {
  const eventsDir = join(getPortugalRunningDataDir(), "events");
  const eventDirs = (await readdir(eventsDir, { withFileTypes: true }))
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
    .map(entry => entry.name).sort();

  // Start empty so images of removed events are not deployed.
  const imageOutputDir = join(process.cwd(), 'public/image');
  await rm(imageOutputDir, { recursive: true, force: true });
  await mkdir(imageOutputDir, { recursive: true });

  const districts = await getAllDistricts();
  const events: Event[] = []
  let rawSnapshots = 0;

  for (const eventDirName of eventDirs) {
    const eventDir = join(eventsDir, eventDirName);
    const sourceData = await readEventInput(eventDir);
    if (sourceData === undefined) { rawSnapshots++; continue; }
    console.log(`Processing event: ${eventDirName}`);
    events.push(await processHtmlEvent(eventDir, sourceData, imageOutputDir, districts));
  }

  if (rawSnapshots) console.warn(`Skipped ${rawSnapshots} raw HTML snapshots without published event data.`);
  const withoutDistrict = events.filter(e => e.district_code === null && (e.location.country ?? 'PT') === 'PT').length;
  if (withoutDistrict) console.warn(`${withoutDistrict} Portuguese/unknown-country events have no district.`);
  return events;
}

async function buildData() {
  console.log('Building static data files...')

  // Ensure output directories exist
  await mkdir(join(process.cwd(), 'public'), { recursive: true })
  await mkdir(dirname(FULL_EVENTS_PATH), { recursive: true })
  // Per-event JSON files are no longer published.
  await rm(join(process.cwd(), 'public/events'), { recursive: true, force: true })

  // Process all events
  console.log('Processing events...')
  const allEvents = await processAllEvents()

  // Deduplicate events by ID, keeping the one with the most recent lastmod
  console.log('Deduplicating events by ID...')
  const eventMap = new Map<number, Event>()
  let duplicatesFound = 0

  for (const event of allEvents) {
    const existing = eventMap.get(event.id)
    if (existing) {
      duplicatesFound++

      // Check if both slugs end with a 4-digit year
      const eventYearMatch = event.slug.match(/-(\d{4})$/)
      const existingYearMatch = existing.slug.match(/-(\d{4})$/)

      let shouldKeepEvent = false
      let reason = ''

      if (eventYearMatch && existingYearMatch) {
        // Both have years, compare them
        const eventYear = parseInt(eventYearMatch[1])
        const existingYear = parseInt(existingYearMatch[1])
        shouldKeepEvent = eventYear > existingYear
        reason = shouldKeepEvent
          ? `year ${eventYear} > ${existingYear}`
          : `year ${existingYear} >= ${eventYear}`
      } else {
        // Use lastmod comparison
        shouldKeepEvent = event.lastmod > existing.lastmod
        reason = shouldKeepEvent
          ? `lastmod ${event.lastmod} > ${existing.lastmod}`
          : `lastmod ${existing.lastmod} >= ${event.lastmod}`
      }

      if (shouldKeepEvent) {
        console.log(`  ⚠ Duplicate ID ${event.id}: keeping "${event.slug}" over "${existing.slug}" (${reason})`)
        eventMap.set(event.id, event)
      } else {
        console.log(`  ⚠ Duplicate ID ${event.id}: keeping "${existing.slug}" over "${event.slug}" (${reason})`)
      }
    } else {
      eventMap.set(event.id, event)
    }
  }

  const events = Array.from(eventMap.values())
  events.sort((a, b) => {
    const a_date = Date.parse(a.date)
    const b_date = Date.parse(b.date);
    if (a_date < b_date)
      return -1;
    return 1;
  });

  if (duplicatesFound > 0) {
    console.log(`✓ Removed ${duplicatesFound} duplicate events, ${events.length} events remaining`)
  }

  // Full data is only read at build time by the static event pages.
  await writeFile(FULL_EVENTS_PATH, JSON.stringify(events))
  // Browsers download the summary.
  await writeFile(join(process.cwd(), 'public/events.json'), JSON.stringify(events.map(toEventSummary)))

  console.log(`✓ Generated ${events.length} events`)
  console.log(`✓ Wrote ${FULL_EVENTS_PATH} and public/events.json`)

  console.log('Static data generation complete!')
}

if (require.main === module) {
  buildData().catch((error) => {
    console.error('Error building data:', error)
    process.exit(1)
  })
}

export { buildData }
