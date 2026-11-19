import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import test from 'node:test'
import { adaptHtmlEvent, descriptionHtml, isHtmlEventData, processHtmlEvent, readEventInput } from './html-event'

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
  assert.deepEqual(event.coordinates, { lat: 38.7, lon: -9.1 })
  assert.equal(event.location, 'Lisboa')
  assert.equal(event.page, data.url)
  assert.equal(event.lastmod, data.modified_at)
  assert.deepEqual(event.images, ['/image/cover.webp'])
  assert.equal(event.district_code, null)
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
    { title: null }, { categories: ['new-category'] }, { event_url: 'javascript:alert(1)' }]) {
    assert.throws(() => adaptHtmlEvent({ ...data, ...change }, []))
  }
  for (const stamp of ['yesterday', '2026-02-31', '2026-02-31T00:00:00Z']) {
    assert.throws(() => adaptHtmlEvent(data, [], stamp))
  }
})

test('legacy WordPress metadata still selects the old adapter', () => {
  assert.equal(isHtmlEventData({ title: { rendered: 'Legacy' } }), false)
  assert.equal(isHtmlEventData(data), true)
  assert.equal(isHtmlEventData({ date_start: null, title: null }), true)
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
