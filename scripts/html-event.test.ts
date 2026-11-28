import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import test from 'node:test'
import { EventCircuits, EventCircuitFromDisplayName, EventCircuitToDisplayName } from '../lib/types'
import { adaptHtmlEvent, descriptionHtml, processHtmlEvent, readEventInput, resolveDistrict, DistrictShape } from './html-event'

const data = {
  id: 123, slug: 'race', title: 'Corrida', url: 'https://example.com/eventos/race/',
  date: '2026-11-29', date_start: '2026-11-29', categories: ['run'], circuits: [],
  description: 'Primeiro & segundo.\n\n<script>alert(1)</script>',
  modified_at: '2026-11-18T22:00:00+00:00',
  coordinates: { latitude: 38.7, longitude: -9.1 },
  location: { name: 'Lisboa', locality: 'Lisboa', country: 'PT' },
}

test('new data maps to calendar schema without changing calendar days', () => {
  const event = adaptHtmlEvent(data, ['/image/cover.webp'])
  assert.equal(event.date, '2026-11-29')
  assert.equal(event.date_end, null)
  assert.deepEqual(event.coordinates, { lat: 38.7, lon: -9.1 })
  assert.deepEqual(event.location, { name: 'Lisboa', street_address: null, locality: 'Lisboa', region: null, country: 'PT' })
  assert.equal(event.source_url, data.url)
  assert.equal(event.registration_url, null)
  assert.equal(event.lastmod, data.modified_at)
  assert.deepEqual(event.images, ['/image/cover.webp'])
  assert.deepEqual(event.subevents, [])
  assert.equal(event.district_code, null)
})

test('every circuit ID emitted by the pinned data registry is accepted and has a distinct display name', async () => {
  const root = process.env.PORTUGAL_RUNNING_DATA_DIR || join(process.cwd(), 'portugal-running-data')
  const registry: Record<string, string> = JSON.parse(await readFile(join(root, 'circuit-ids.json'), 'utf8'))
  const ids = [...new Set(Object.values(registry))].sort()
  assert.deepEqual([...EventCircuits].sort(), ids)
  const event = adaptHtmlEvent({ ...data, circuits: ids }, [])
  assert.deepEqual(event.circuits, ids)
  for (const id of event.circuits) {
    const label = EventCircuitToDisplayName(id)
    assert.ok(label.trim())
    assert.equal(EventCircuitFromDisplayName(label), id)
  }
  assert.throws(() => adaptHtmlEvent({ ...data, circuits: ['unreviewed-new-circuit'] }, []))
})

test('approximate race gains retain the approximation in published notes', () => {
  const notes = ['⛰️ ~300 m D+', '⛰️ ~456 m D+']
  const subevents = notes.map(note => ({ name: 'Trail', date: null, time: null, pricing: [], schedule_notes: [note] }))
  assert.deepEqual(adaptHtmlEvent({ ...data, subevents }, []).subevents.map(s => s.notes), notes.map(note => [note]))
})

test('race days outside the published dates widen the event', () => {
  const race = (date: string | null) => ({ name: date ?? 'sem data', date, time: null, pricing: [] })
  const widened = adaptHtmlEvent({ ...data, date_end: '2026-11-29', subevents: [race('2026-11-28'), race('2026-11-30'), race(null)] }, [])
  assert.equal(widened.date, '2026-11-28')
  assert.equal(widened.date_end, '2026-11-30')
  const sameDay = adaptHtmlEvent({ ...data, subevents: [race('2026-11-29')] }, [])
  assert.equal(sameDay.date, '2026-11-29')
  assert.equal(sameDay.date_end, null)
})

test('subevents and price phases are normalized to explicit nulls', () => {
  const event = adaptHtmlEvent({ ...data, subevents: [{
    name: 'Meia Maratona (21 km)', date: '2026-11-29', time: '10:00',
    pricing: [
      { name: '1ª Fase', price: '22,00 €', until: '2026-06-08' },
      { name: 'Natal', price: '10 €', after: '2026-12-01', until: '2026-12-31', after_inclusive: true },
      { name: null, price: 'Gratuito', until: null, after: null },
    ],
  }] }, [])
  assert.deepEqual(event.subevents[0], {
    name: 'Meia Maratona (21 km)', date: '2026-11-29', date_end: null, time: '10:00', times: [],
    start_note: null, notes: [],
    pricing: [
      { name: '1ª Fase', price: '22,00 €', until: '2026-06-08', after: null, after_inclusive: false },
      { name: 'Natal', price: '10 €', until: '2026-12-31', after: '2026-12-01', after_inclusive: true },
      { name: null, price: 'Gratuito', until: null, after: null, after_inclusive: false },
    ],
  })
})

test('free-text start times are kept as a note, not as a clock time', () => {
  const event = adaptHtmlEvent({ ...data, subevents: [
    { name: 'A', date: null, time: 'Vários horários', pricing: [], schedule_notes: ['2432m D+'] },
    { name: 'B', date: null, time: null, times: ['10:00', '10:15'], pricing: [] },
    { name: 'C', date: null, time: '25:00', pricing: [] },
  ] }, [])
  assert.deepEqual(event.subevents.map(s => [s.time, s.times, s.start_note, s.notes]), [
    [null, [], 'Vários horários', ['2432m D+']],
    [null, ['10:00', '10:15'], null, []],
    [null, [], '25:00', []],
  ])
})

test('invalid links are dropped instead of published or failing the build', () => {
  const event = adaptHtmlEvent({ ...data, event_url: 'javascript:alert(1)', results_url: 'http://Trilhos%20do%20Burel%202025',
    registration_url: 'not a url', regulations_url: 'https://example.com/r.pdf' }, [])
  assert.deepEqual([event.event_url, event.results_url, event.registration_url, event.regulations_url],
    [null, null, null, 'https://example.com/r.pdf'])
})

test('FAQ entries are carried through', () => {
  const faq = [{ question: 'Quando?', answer: 'Domingo.' }]
  assert.deepEqual(adaptHtmlEvent({ ...data, faq }, []).faq, faq)
  assert.deepEqual(adaptHtmlEvent(data, []).faq, [])
  assert.throws(() => adaptHtmlEvent({ ...data, faq: [{ question: '', answer: 'x' }] }, []))
})

test('districts come from the published region, then from coordinates', () => {
  const square = (x: number, y: number) => ({ type: 'GeometryCollection', geometries: [
    { type: 'Polygon', coordinates: [[[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1], [x, y]]] },
  ] })
  const districts: DistrictShape[] = [
    { code: 7, name: 'Évora', geo_shape: square(0, 0) },
    { code: 11, name: 'Lisboa', geo_shape: square(10, 10) },
    { code: 20, name: 'Açores', geo_shape: square(20, 20) },
    { code: 30, name: 'Madeira', geo_shape: square(30, 30) },
  ]
  const loc = { name: null, street_address: null, locality: null, region: null, country: 'PT' }
  assert.equal(resolveDistrict({ ...loc, region: 'evora' }, { lat: 10.5, lon: 10.5 }, districts), 7)
  assert.equal(resolveDistrict(loc, { lat: 10.5, lon: 10.5 }, districts), 11)
  assert.equal(resolveDistrict({ ...loc, country: null }, { lat: 0.5, lon: 0.5 }, districts), 7)
  assert.equal(resolveDistrict(loc, { lat: 5, lon: 5 }, districts), null)
  assert.equal(resolveDistrict({ ...loc, country: 'ES', region: 'Lisboa' }, null, districts), null)
  assert.equal(adaptHtmlEvent({ ...data, location: { ...data.location, region: 'Lisboa' } }, [], null, districts).district_code, 11)
  assert.equal(resolveDistrict({ ...loc, country: null, name: 'Estremoz, Évora' }, null, districts), 7)
  assert.equal(resolveDistrict({ ...loc, country: null, street_address: 'Sintra (Lisboa)' }, null, districts), 11)
  assert.equal(resolveDistrict({ ...loc, country: null, name: 'Madrid, Espanha' }, null, districts), null)
  assert.equal(resolveDistrict({ ...loc, region: 'Ilha da Madeira' }, null, districts), 30)
  assert.equal(resolveDistrict({ ...loc, region: 'Ilha de São Miguel' }, null, districts), 20)
  assert.equal(resolveDistrict({ ...loc, region: 'Ilha da Bahia' }, null, districts), null)
})

test('plain descriptions are escaped before entering the HTML renderer', () => {
  assert.equal(descriptionHtml(data.description), '<p>Primeiro &amp; segundo.</p>\n<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>')
  assert.equal(descriptionHtml(null), '')
})

test('unknown coordinates remain absent and sitemap marker takes precedence', () => {
  for (const coordinates of ['unknown', null, undefined]) {
    assert.equal(adaptHtmlEvent({ ...data, coordinates }, [], '2026-11-19T12:00:00Z\n').coordinates, null)
  }
  assert.equal(adaptHtmlEvent(data, [], '2026-11-19T12:00:00Z\n').lastmod, '2026-11-19T12:00:00Z')
  assert.equal(adaptHtmlEvent({ ...data, modified_at: null }, []).lastmod, '')
})

test('malformed data and URLs fail rather than being silently omitted', () => {
  for (const change of [{ date: '2026-02-31' }, { coordinates: { latitude: 91, longitude: 0 } },
    { title: null }, { categories: ['new-category'] }]) {
    assert.throws(() => adaptHtmlEvent({ ...data, ...change }, []))
  }
  for (const stamp of ['yesterday', '2026-02-31', '2026-02-31T00:00:00Z']) {
    assert.throws(() => adaptHtmlEvent(data, [], stamp))
  }
})

test('bare archived HTML is not mistaken for a damaged published event', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'calendar-input-'))
  try {
    await assert.rejects(readEventInput(directory), /Missing data.json/)
    await writeFile(join(directory, 'page.html'), '<html>saved input</html>')
    assert.equal(await readEventInput(directory), undefined)
    await writeFile(join(directory, 'lastmod'), '2026-11-19')
    await assert.rejects(readEventInput(directory), /Missing data.json/)
    await writeFile(join(directory, 'data.json'), 'malformed')
    await assert.rejects(readEventInput(directory), SyntaxError)
    await writeFile(join(directory, 'data.json'), 'null')
    assert.equal(await readEventInput(directory), null) // Not the raw-input sentinel.
    await writeFile(join(directory, 'data.json'), JSON.stringify(data))
    assert.deepEqual(await readEventInput(directory), data)
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('actual image formats are preserved and negative-cache files are not media', async () => {
  const root = await mkdtemp(join(tmpdir(), 'calendar-html-'))
  try {
    const directory = join(root, 'race'), output = join(root, 'image')
    await mkdir(directory); await mkdir(output)
    await writeFile(join(directory, 'cover.webp'), 'original image bytes')
    await writeFile(join(directory, 'image-001.not-found.json'), '{"status":404}')
    await writeFile(join(directory, 'regulations.invalid-pdf.json'), '{"reason":"bad"}')
    const event = await processHtmlEvent(directory, data, output)
    assert.equal(event.images.length, 1)
    assert.match(event.images[0], /^\/image\/[a-f0-9]{64}\.webp$/)
    assert.equal(await readFile(join(output, event.images[0].split('/').pop()!), 'utf8'), 'original image bytes')
    assert.deepEqual((await processHtmlEvent(directory, data, output)).images, event.images)
    await writeFile(join(directory, 'cover.png'), 'duplicate')
    await assert.rejects(processHtmlEvent(directory, data, output), /Ambiguous image/)
  } finally { await rm(root, { recursive: true, force: true }) }
})
