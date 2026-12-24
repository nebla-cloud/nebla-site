import { readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'node-html-parser'
import { MOVED, REDIRECTS, ROUTES } from './routes.mjs'

const ORIGIN = 'https://nebla.dev'

// Headings other sites, released panels and old guides link to. Keep them when a page is rewritten.
export const REQUIRED_ANCHORS = [
  '/docs/install#upgrade',
  '/docs/install#back-up',
  '/docs/install#environment-variables',
  '/docs/install#behind-a-reverse-proxy',
  '/docs/projects#api-tokens',
  '/docs/proxmox#vxlan-host-firewall',
  '/docs/proxmox-reference#privileges',
  '/docs/sign-in#single-sign-on',
  '/docs/cli#install'
]

const norm = path => path.replace(/\/$/, '') || '/'

// Every internal link must reach a page on the site and, if it names one, a heading on that page.
export function checkLinks(pages, required = []) {
  const docs = new Map(pages.map(p => [p.route, parse(p.html)]))
  const ids = new Map([...docs].map(([route, doc]) => [route, new Set(doc.querySelectorAll('[id]').map(e => e.getAttribute('id')))]))
  const skip = new Set([...Object.keys(REDIRECTS), ...Object.keys(MOVED)])
  const errs = []
  const check = (from, href) => {
    const local = href.startsWith(ORIGIN) ? href.slice(ORIGIN.length) || '/' : href
    if (!local.startsWith('#') && (!local.startsWith('/') || local.startsWith('//'))) return
    const [target, hash] = local.split('#')
    const path = target ? norm(target) : from
    if (skip.has(path) || extname(path)) return
    if (!ids.has(path)) errs.push(`${from}: no page ${path}`)
    else if (hash && !ids.get(path).has(decodeURIComponent(hash))) errs.push(`${from}: no #${hash} on ${path}`)
  }
  for (const [route, doc] of docs) {
    for (const a of doc.querySelectorAll('a[href]')) check(route, a.getAttribute('href'))
  }
  for (const link of required) check('required', link)
  return [...new Set(errs)]
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pages = ROUTES.map(route => ({ route, html: readFileSync(join('.output/public', route, 'index.html'), 'utf8') }))
  const errs = checkLinks(pages, REQUIRED_ANCHORS)
  errs.forEach(e => console.error(e))
  console.log(errs.length ? `check-links: ${errs.length} problem(s)` : 'check-links: ok')
  process.exit(errs.length ? 1 : 0)
}
