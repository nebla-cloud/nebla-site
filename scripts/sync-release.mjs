// Copies what the docs are checked against from the latest Nebla release into app/data/nebla.
// Usage: node scripts/sync-release.mjs [--body=<file>]
// Prints { changed, version, url, gaps } as JSON. --body writes the text for a pull request that lists the gaps.
// It uses GITHUB_TOKEN if set. Nothing in app/data/nebla changes unless every download succeeds.
import { execFile, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { parse } from 'yaml'
import { COVERAGE_FILE, commandsFromHelp, docsPages, findGaps } from './coverage.mjs'

const REPO = 'nebla-cloud/nebla'
const DATA = 'app/data/nebla'
const SOURCES = { 'openapi.yaml': 'api/openapi.yaml', 'compose.yaml': 'deploy/compose.yaml', 'env.example': 'deploy/.env.example' }

const parts = tag => tag.replace(/^v/, '').split('.').map(Number)
const compare = (a, b) => parts(a).map((n, i) => n - parts(b)[i]).find(d => d) ?? 0

export function latestRelease(releases) {
  return releases
    .filter(r => !r.draft && !r.prerelease && /^v\d+\.\d+\.\d+$/.test(r.tag_name))
    .sort((a, b) => compare(b.tag_name, a.tag_name))[0]
}

async function cliCommands({ release, version, platform, download, runCli }) {
  const name = `nebla_${version}_${platform}.tar.gz`
  const url = file => release.assets.find(a => a.name === file)?.browser_download_url
  if (!url(name) || !url('checksums.txt')) throw new Error(`v${version} has no ${name} with checksums yet`)
  const [archive, checksums] = await Promise.all([download(url(name)), download(url('checksums.txt'))])
  const expected = checksums.toString().split('\n').map(l => l.trim().split(/\s+/)).find(([, file]) => file === name)?.[0]
  if (createHash('sha256').update(archive).digest('hex') !== expected) throw new Error(`${name} doesn't match its checksum`)
  return commandsFromHelp(args => runCli(archive, args))
}

export async function syncRelease({ api, download, runCli, dir, platform }) {
  const current = JSON.parse(readFileSync(join(dir, DATA, 'version.json'), 'utf8')).version
  const release = latestRelease(await api(`repos/${REPO}/releases?per_page=30`))
  if (!release || compare(release.tag_name, current) <= 0) return { changed: false }

  const version = release.tag_name.slice(1)
  const [commands, ...texts] = await Promise.all([
    cliCommands({ release, version, platform, download, runCli }),
    ...Object.values(SOURCES).map(path => download(`https://raw.githubusercontent.com/${REPO}/${release.tag_name}/${path}`).then(String))
  ])
  const files = Object.fromEntries(Object.keys(SOURCES).map((name, i) => [name, texts[i]]))
  const gaps = findGaps({
    env: files['env.example'],
    commands,
    spec: parse(files['openapi.yaml']),
    pages: docsPages(pathToFileURL(join(dir, 'content/docs/'))),
    coverage: JSON.parse(readFileSync(join(dir, COVERAGE_FILE), 'utf8'))
  })
  files['cli-commands.json'] = JSON.stringify(commands, null, 2) + '\n'
  files['version.json'] = JSON.stringify({ version }, null, 2) + '\n'

  const staged = mkdtempSync(join(dir, dirname(DATA), '.sync-'))
  try {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(staged, name), text)
    for (const name of Object.keys(files)) renameSync(join(staged, name), join(dir, DATA, name))
  } finally {
    rmSync(staged, { recursive: true, force: true })
  }
  return { changed: true, version, url: release.html_url, gaps }
}

const FIX = {
  setting: g => `Setting \`${g.name}\`: add it to \`${g.page}\``,
  command: g => `Command \`${g.name}\`: add it to \`${g.page}\``,
  api: g => g.page === COVERAGE_FILE
    ? `API \`${g.name}\`: name its guide in \`${COVERAGE_FILE}\`, or \`null\` to leave it out`
    : `API \`${g.name}\`: its guide \`${g.page}\` is missing`
}

export function prBody({ version, url, gaps }) {
  return [
    `Nebla v${version} is out, and the docs don't fully cover it yet. This branch already has the release's API spec, Compose file, settings and CLI commands.`,
    `[What changed in v${version}](${url})`,
    ...(gaps.length ? ['## Missing from the docs', gaps.map(g => `- [ ] ${FIX[g.kind](g)}`).join('\n')] : []),
    `Push the missing docs to this branch and merge it. Pull requests opened by a workflow don't start CI until someone pushes to them.`
  ].join('\n\n') + '\n'
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const headers = { 'user-agent': 'nebla-site', ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) }
  const get = async (url, init) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(120_000), ...init })
    if (!res.ok) throw new Error(`${res.status} ${url}`)
    return res
  }
  const work = mkdtempSync(join(tmpdir(), 'nebla-cli-'))
  let bin
  const unpack = (archive) => {
    writeFileSync(join(work, 'cli.tar.gz'), archive)
    mkdirSync(join(work, 'cli'))
    execFileSync('tar', ['-xzf', join(work, 'cli.tar.gz'), '-C', join(work, 'cli')])
    return join(work, 'cli', 'nebla')
  }
  try {
    const result = await syncRelease({
      dir: fileURLToPath(new URL('..', import.meta.url)),
      platform: `${process.platform}_${process.arch === 'x64' ? 'amd64' : process.arch}`,
      api: async path => (await get(`https://api.github.com/${path}`, { headers })).json(),
      download: async url => Buffer.from(await (await get(url)).arrayBuffer()),
      // The CLI needs no login for its help, and gets none of the job's environment.
      runCli: async (archive, args) => (await promisify(execFile)(bin ??= unpack(archive), [...args, '--help'], { env: { HOME: work } })).stdout
    })
    const body = process.argv.find(a => a.startsWith('--body='))?.slice(7)
    if (body && result.changed) writeFileSync(body, prBody(result))
    console.log(JSON.stringify(result))
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}
