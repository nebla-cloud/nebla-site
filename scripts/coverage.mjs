// Finds settings, CLI commands and API paths of a Nebla release that the docs don't mention.
import { readdirSync, readFileSync } from 'node:fs'

const DOCS_DIR = new URL('../content/docs/', import.meta.url)
export const COVERAGE_FILE = 'app/data/docs-coverage.json'

const mentions = (text, name) => new RegExp(`(?<![\\w-])${name.replaceAll(' ', '\\s+')}(?![\\w-])`).test(text)

// Admin paths are tracked one by one, so a new settings page shows up. Everything else goes by its first segment.
const apiGroup = path => path.startsWith('/admin/') ? path : path.split('/')[1]

// Every docs page's Markdown by route.
export function docsPages(dir = DOCS_DIR) {
  return Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.md')).map((f) => {
    const slug = f.replace(/^\d+\./, '').replace(/\.md$/, '')
    return [slug === 'index' ? '/docs' : `/docs/${slug}`, readFileSync(new URL(f, dir), 'utf8')]
  }))
}

export function findGaps({ env, commands, spec, pages, coverage }) {
  const settings = [...env.matchAll(/^#?\s?([A-Z][A-Z0-9_]+)=/gm)].map(m => m[1])
  const missing = (kind, names, page) => [...new Set(names)].filter(n => !mentions(pages[page] ?? '', n)).map(name => ({ kind, name, page }))
  const api = [...new Set(Object.keys(spec.paths).map(apiGroup))].flatMap((name) => {
    if (!(name in coverage)) return [{ kind: 'api', name, page: COVERAGE_FILE }]
    return coverage[name] === null || coverage[name] in pages ? [] : [{ kind: 'api', name, page: coverage[name] }]
  })
  return [...missing('setting', settings, '/docs/configuration'), ...missing('command', commands, '/docs/cli'), ...api]
}

// Walks `nebla --help` and returns every command that has no subcommands. run gets the arguments before --help.
export async function commandsFromHelp(run, args = []) {
  const section = (await run(args)).split(/^Available Commands:\n/m)[1]?.split('\n\n')[0]
  if (!section) return [['nebla', ...args].join(' ')]
  const names = section.split('\n').map(l => l.trim().split(/\s+/)[0]).filter(n => n && !['help', 'completion'].includes(n))
  return (await Promise.all(names.map(n => commandsFromHelp(run, [...args, n])))).flat().sort()
}
