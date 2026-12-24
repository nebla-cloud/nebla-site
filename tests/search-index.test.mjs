import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { checkSearch } from '../scripts/check-site.mjs'

const pages = [
  { route: '/features', html: '<h1>Features</h1>' },
  { route: '/docs/volumes', html: '<h1>Volumes</h1><h2 id="make-it-bigger">Make it bigger</h2>' },
  { route: '/docs/api/volumes', html: '<h1>Volumes API</h1>' }
]
const entry = (id, title = 'T') => ({ id, title, titles: [], level: id.endsWith('#volumes') || !id.includes('#') ? 1 : 2, content: '' })

test('a complete index passes, and pages outside the docs need no entry', () => {
  assert.deepEqual(checkSearch([entry('/docs/volumes'), entry('/docs/volumes#make-it-bigger'), entry('/docs/api/volumes')], pages), [])
})

test('reports a docs page with no entry', () => {
  assert.deepEqual(checkSearch([entry('/docs/volumes')], pages), ['search: no entry for /docs/api/volumes'])
})

test('reports an entry whose page or heading does not exist', () => {
  const index = [entry('/docs/volumes'), entry('/docs/api/volumes'), entry('/docs/volumes#gone'), entry('/docs/nope')]
  assert.deepEqual(checkSearch(index, pages), ['search: no #gone on /docs/volumes', 'search: no page /docs/nope'])
})

test('reports an empty title and a repeated entry', () => {
  const index = [entry('/docs/volumes', ' '), entry('/docs/api/volumes'), entry('/docs/api/volumes')]
  assert.deepEqual(checkSearch(index, pages), ['search: /docs/volumes has no title', 'search: /docs/api/volumes is listed twice'])
})

test('reports a page heading listed apart from its page', () => {
  const html = '<h1 id="volumes">Volumes</h1>'
  const index = [entry('/docs/volumes'), entry('/docs/volumes#volumes')]
  assert.deepEqual(checkSearch(index, [{ route: '/docs/volumes', html }]), ['search: /docs/volumes#volumes repeats its page'])
})

test('nginx makes browsers check for a new index', () => {
  const conf = readFileSync(new URL('../deploy/nginx.conf', import.meta.url), 'utf8')
  assert.match(conf, /location = \/docs-search\.json \{[^}]*Cache-Control "no-cache"[^}]*\}/)
})
