import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { latestRelease, prBody, syncRelease } from '../scripts/sync-release.mjs'

const ARCHIVE = 'nebla_0.6.0_linux_amd64.tar.gz'
const release = (tag, extra = {}) => ({
  tag_name: tag, draft: false, prerelease: false, html_url: `https://github.com/nebla-cloud/nebla/releases/tag/${tag}`,
  assets: [ARCHIVE, 'checksums.txt'].map(name => ({ name, browser_download_url: `https://dl/${name}` })), ...extra
})

// A small copy of the site that documents 0.5.0, and a release that can be downloaded.
function setup({ releases = [release('v0.6.0')], files = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'sync-'))
  const put = (file, text) => { mkdirSync(join(dir, file, '..'), { recursive: true }); writeFileSync(join(dir, file), text) }
  for (const f of ['openapi.yaml', 'compose.yaml', 'env.example', 'cli-commands.json']) put(`app/data/nebla/${f}`, 'old')
  put('app/data/nebla/version.json', '{\n  "version": "0.5.0"\n}\n')
  put('app/data/docs-coverage.json', '{"servers":"/docs"}')
  put('content/docs/00.index.md', '')
  put('content/docs/30.configuration.md', '`PANEL_PORT`')
  put('content/docs/40.cli.md', 'nebla version')
  const web = {
    'openapi.yaml': 'paths:\n  /servers: {}\n',
    'compose.yaml': 'name: nebla\n',
    '.env.example': 'PANEL_PORT=8080\n',
    [ARCHIVE]: 'binary',
    'checksums.txt': `${createHash('sha256').update('binary').digest('hex')}  ${ARCHIVE}\n`,
    ...files
  }
  const deps = {
    dir,
    platform: 'linux_amd64',
    api: async () => releases,
    download: async (url) => {
      const body = web[url.split('/').at(-1)]
      if (body === undefined) throw new Error(`404 ${url}`)
      return Buffer.from(body)
    },
    runCli: async (_archive, args) => args.length ? 'Flags:' : 'Available Commands:\n  version  Print\n\nFlags:'
  }
  const data = () => Object.fromEntries(readdirSync(join(dir, 'app/data/nebla')).map(f => [f, readFileSync(join(dir, 'app/data/nebla', f), 'utf8')]))
  return { deps, data }
}

test('the release already documented changes nothing', async () => {
  const { deps, data } = setup({ releases: [release('v0.5.0')] })
  const before = data()
  assert.deepEqual(await syncRelease(deps), { changed: false })
  assert.deepEqual(data(), before)
})

test('drafts, pre-releases and other tags are ignored', () => {
  const skipped = [release('v0.9.0', { draft: true }), release('v0.8.0', { prerelease: true }), release('v0.7.0-rc.1'), release('sdk/v1.0.0')]
  assert.equal(latestRelease([...skipped, release('v0.5.0')]).tag_name, 'v0.5.0')
  assert.equal(latestRelease(skipped), undefined)
})

test('versions compare as numbers, whatever the order', () => {
  assert.equal(latestRelease([release('v0.9.0'), release('v0.10.0'), release('v0.9.9')]).tag_name, 'v0.10.0')
})

test('an older release never replaces a newer one', async () => {
  const { deps } = setup({ releases: [release('v0.4.9')] })
  assert.deepEqual(await syncRelease(deps), { changed: false })
})

test('a documented release writes all five files', async () => {
  const { deps, data } = setup()
  assert.deepEqual(await syncRelease(deps), { changed: true, version: '0.6.0', url: release('v0.6.0').html_url, gaps: [] })
  assert.deepEqual(data(), {
    'cli-commands.json': '[\n  "nebla version"\n]\n',
    'compose.yaml': 'name: nebla\n',
    'env.example': 'PANEL_PORT=8080\n',
    'openapi.yaml': 'paths:\n  /servers: {}\n',
    'version.json': '{\n  "version": "0.6.0"\n}\n'
  })
})

test('a release with an undocumented setting writes the files and reports it', async () => {
  const { deps, data } = setup({ files: { '.env.example': 'PANEL_PORT=8080\nPANEL_NEW=1\n' } })
  const { gaps } = await syncRelease(deps)
  assert.deepEqual(gaps, [{ kind: 'setting', name: 'PANEL_NEW', page: '/docs/configuration' }])
  assert.match(data()['version.json'], /0\.6\.0/)
})

for (const [name, files, error] of [
  ['a wrong checksum', { 'checksums.txt': `${'0'.repeat(64)}  ${ARCHIVE}\n` }, /checksum/],
  ['a missing checksum', { 'checksums.txt': '' }, /checksum/],
  ['a failed download', { 'openapi.yaml': undefined }, /404/]
]) {
  test(`${name} stops the sync and leaves the files alone`, async () => {
    const { deps, data } = setup({ files })
    const before = data()
    await assert.rejects(syncRelease(deps), error)
    assert.deepEqual(data(), before)
  })
}

test('a release without a CLI for this machine stops the sync', async () => {
  const { deps } = setup({ releases: [release('v0.6.0', { assets: [] })] })
  await assert.rejects(syncRelease(deps), /nebla_0\.6\.0_linux_amd64/)
})

test('the pull request lists each gap with where to fix it', () => {
  const body = prBody({ version: '0.6.0', url: 'https://x/v0.6.0', gaps: [{ kind: 'setting', name: 'PANEL_NEW', page: '/docs/configuration' }, { kind: 'api', name: 'disks', page: 'app/data/docs-coverage.json' }] })
  assert.match(body, /v0\.6\.0/)
  assert.match(body, /- \[ \] Setting `PANEL_NEW`: add it to `\/docs\/configuration`/)
  assert.match(body, /- \[ \] API `disks`: name its guide in `app\/data\/docs-coverage\.json`/)
})
