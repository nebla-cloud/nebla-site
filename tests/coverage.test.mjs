import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { commandsFromHelp, docsPages, findGaps } from '../scripts/coverage.mjs'

const spec = paths => ({ paths: Object.fromEntries(paths.map(p => [p, { get: { operationId: p } }])) })
const base = () => ({
  env: '# Port\nPANEL_PORT=8080\n# PANEL_QUOTA=1\n',
  commands: ['nebla server create', 'nebla version'],
  spec: spec(['/servers', '/servers/{id}', '/admin/users']),
  pages: {
    '/docs/configuration': 'Set `PANEL_PORT` and `PANEL_QUOTA`.',
    '/docs/cli': '```sh\nnebla server create --name a\nnebla version\n```',
    '/docs/servers': '',
    '/docs/admin': ''
  },
  coverage: { 'servers': '/docs/servers', '/admin/users': '/docs/admin' }
})
const gaps = change => findGaps(change(base()))

test('a fully documented release has no gaps', () => {
  assert.deepEqual(findGaps(base()), [])
})

test('reports a new setting', () => {
  assert.deepEqual(gaps(r => ({ ...r, env: r.env + 'PANEL_NEW=\n' })), [{ kind: 'setting', name: 'PANEL_NEW', page: '/docs/configuration' }])
})

test('a longer setting name does not cover a shorter one', () => {
  const r = base()
  r.pages['/docs/configuration'] = '`PANEL_PORT_RANGE` and `PANEL_QUOTA`'
  assert.deepEqual(findGaps(r), [{ kind: 'setting', name: 'PANEL_PORT', page: '/docs/configuration' }])
})

test('reports a new command, even when its parent is mentioned', () => {
  assert.deepEqual(gaps(r => ({ ...r, commands: [...r.commands, 'nebla server clone'] })), [{ kind: 'command', name: 'nebla server clone', page: '/docs/cli' }])
})

test('a longer command name does not cover a shorter one', () => {
  const r = base()
  r.commands.push('nebla server reset')
  r.pages['/docs/cli'] += '\nnebla server reset-password a'
  assert.deepEqual(findGaps(r), [{ kind: 'command', name: 'nebla server reset', page: '/docs/cli' }])
})

test('reports a new API group once', () => {
  const r = base()
  r.spec = spec([...Object.keys(r.spec.paths), '/disks', '/disks/{id}'])
  assert.deepEqual(findGaps(r), [{ kind: 'api', name: 'disks', page: 'app/data/docs-coverage.json' }])
})

test('reports a new admin path by its full path', () => {
  const r = base()
  r.spec = spec([...Object.keys(r.spec.paths), '/admin/settings/sso'])
  assert.deepEqual(findGaps(r), [{ kind: 'api', name: '/admin/settings/sso', page: 'app/data/docs-coverage.json' }])
})

test('reports a coverage entry whose guide has gone', () => {
  const r = base()
  r.coverage.servers = '/docs/gone'
  assert.deepEqual(findGaps(r), [{ kind: 'api', name: 'servers', page: '/docs/gone' }])
})

test('null marks an API group as left out on purpose', () => {
  const r = base()
  r.coverage.servers = null
  assert.deepEqual(findGaps(r), [])
})

test('commandsFromHelp lists leaf commands and skips help and completion', async () => {
  const help = {
    '': 'Usage:\n  nebla [command]\n\nAvailable Commands:\n  completion  Generate\n  help        Help\n  server      Manage servers\n  version     Print\n\nFlags:\n  -h, --help',
    'server': 'Available Commands:\n  backup      Backups\n  create      Create a server\n\nFlags:',
    'server backup': 'Available Commands:\n  now         Back up now\n\nFlags:'
  }
  const run = async args => help[args.join(' ')] ?? 'Usage:\n  nebla x [flags]\n\nFlags:'
  assert.deepEqual(await commandsFromHelp(run), ['nebla server backup now', 'nebla server create', 'nebla version'])
})

const data = f => readFileSync(new URL(`../app/data/${f}`, import.meta.url), 'utf8')

test('the docs cover the Nebla release they describe', () => {
  assert.deepEqual(findGaps({
    env: data('nebla/env.example'),
    commands: JSON.parse(data('nebla/cli-commands.json')),
    spec: parse(data('nebla/openapi.yaml')),
    pages: docsPages(),
    coverage: JSON.parse(data('docs-coverage.json'))
  }), [])
})
