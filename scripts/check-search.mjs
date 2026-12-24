// Tries the docs search in a real browser: pnpm preview, then pnpm check:search [--base=URL].
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const base = process.argv.find(a => a.startsWith('--base='))?.slice(7) ?? 'http://localhost:3000'
const INDEX = '**/docs-search.json'
const browser = await chromium.launch({ channel: 'chrome' })
const failed = []

async function check(name, route, run) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(10000)
  const outside = []
  page.on('request', r => new URL(r.url()).origin !== new URL(base).origin && /^http/.test(r.url()) && outside.push(r.url()))
  try {
    await page.goto(base + route, { waitUntil: 'networkidle' })
    await run(page, page.getByPlaceholder('Search docs'))
    assert.deepEqual(outside, [], 'requests to other sites')
    console.log(`ok   ${name}`)
  } catch (err) {
    failed.push(name)
    console.error(`FAIL ${name}\n${err.message}`)
  }
  await page.close()
}

// The first result, once it reads like this. Before anyone types, the list already holds every page.
const first = (page, text) => page.getByRole('option').first().filter({ hasText: text })

const openSearch = async (page, box) => {
  await page.keyboard.press('ControlOrMeta+k')
  await box.waitFor()
}

await Promise.all([
  check('the shortcut opens search, and Enter opens the first result', '/docs', async (page, box) => {
    let downloads = 0
    page.on('request', r => r.url().endsWith('/docs-search.json') && downloads++)
    await openSearch(page, box)
    await box.fill('rescue')
    await first(page, /^\s*Rescue mode/).waitFor()
    await page.keyboard.press('Enter')
    await page.waitForURL('**/docs/rescue')
    await openSearch(page, box)
    assert.equal(downloads, 1, 'the index downloads once')
  }),
  check('an API call is found by its path', '/docs/volumes', async (page, box) => {
    await openSearch(page, box)
    await box.fill('POST /v1/volumes')
    await first(page, /Create a volume/).click()
    await page.waitForURL('**/docs/api/volumes#post-volumes')
  }),
  check('the button opens search on a phone', '/docs', async (page, box) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.getByRole('button', { name: 'Search docs' }).filter({ visible: true }).click()
    await box.waitFor()
  }),
  check('a word that matches nothing says so', '/docs', async (page, box) => {
    await openSearch(page, box)
    await box.fill('zzqxv')
    await page.getByText('No results for "zzqxv"').waitFor()
  }),
  check('a failed download can be retried', '/docs', async (page, box) => {
    await page.route(INDEX, r => r.abort())
    await openSearch(page, box)
    await page.getByText('Search didn\'t load. Try again.').waitFor()
    await page.unroute(INDEX)
    await page.getByRole('button', { name: 'Try again' }).click()
    await box.fill('rescue')
    await first(page, /^\s*Rescue mode/).waitFor()
  }),
  check('the shortcut does nothing outside the docs', '/features', async (page, box) => {
    await page.keyboard.press('ControlOrMeta+k')
    await page.waitForTimeout(500)
    assert.equal(await box.count(), 0)
  })
])
await browser.close()
console.log(failed.length ? `check-search: ${failed.length} problem(s)` : 'check-search: ok')
process.exit(failed.length ? 1 : 0)
