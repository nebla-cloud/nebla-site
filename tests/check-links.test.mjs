import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkLinks } from '../scripts/check-links.mjs'

const a = links => ({ route: '/docs/a', html: `<h1 id="a">A</h1>${links.map(l => `<a href="${l}">x</a>`).join('')}` })
const b = { route: '/docs/b', html: '<h1>B</h1><h2 id="set-up">Set up</h2>' }
const check = (...links) => checkLinks([a(links), b])

test('accepts links to pages and headings that exist', () => {
  assert.deepEqual(check('/docs/b', '/docs/b#set-up', '#a'), [])
})

test('treats a trailing slash as the same page', () => {
  assert.deepEqual(check('/docs/b/', '/docs/b/#set-up'), [])
})

test('reports a link to a missing page', () => {
  assert.deepEqual(check('/docs/nope'), ['/docs/a: no page /docs/nope'])
})

test('reports a link to a missing heading', () => {
  assert.deepEqual(check('/docs/b#nope', '#nope'), ['/docs/a: no #nope on /docs/b', '/docs/a: no #nope on /docs/a'])
})

test('ignores external links, mail links and files', () => {
  assert.deepEqual(check('https://example.com/x#y', 'mailto:a@example.com', '/favicon.svg'), [])
})

test('checks full links to nebla.dev like local ones', () => {
  assert.deepEqual(check('https://nebla.dev/docs/nope'), ['/docs/a: no page /docs/nope'])
})

test('accepts short links and moved pages', () => {
  assert.deepEqual(check('/discord', 'https://nebla.dev/discord', '/install'), [])
})

test('reports a required anchor that has gone', () => {
  assert.deepEqual(checkLinks([b], ['/docs/b#set-up', '/docs/b#old']), ['required: no #old on /docs/b'])
})
