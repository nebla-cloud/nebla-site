import { MOVED, REDIRECTS, ROUTES } from './scripts/routes.mjs'

export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@nuxt/ui', '@nuxt/content', '@nuxt/fonts'],
  devtools: { enabled: false },
  components: [{ path: '~/components', pathPrefix: false }],
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
      ]
    }
  },
  colorMode: { preference: 'system', fallback: 'light' },
  ui: { fonts: false },
  fonts: {
    families: [{ name: 'Onest', provider: 'google', weights: [400, 500, 600, 700, 800] }]
  },
  content: { build: { markdown: { highlight: { theme: { light: 'github-light-high-contrast', default: 'github-light-high-contrast', dark: 'github-dark-high-contrast' }, langs: ['yaml', 'dotenv', 'sh', 'bash', 'json', 'ini', 'go', 'hcl', 'nginx'] } } } },
  // Every icon ships with the site, also those named in app/data. Without the bundle, an icon that loads slowly during
  // the build would be fetched from Iconify by each visitor.
  icon: {
    serverBundle: 'local',
    clientBundle: { scan: { globInclude: ['app/**/*.{vue,ts}', 'content/**/*.md'] } },
    fallbackToApi: false,
    fetchTimeout: 15000
  },
  routeRules: {
    ...Object.fromEntries(Object.entries(REDIRECTS).map(([from, to]) => [from, { redirect: { to, statusCode: 302 } }])),
    ...Object.fromEntries(Object.entries(MOVED).map(([from, to]) => [from, { redirect: { to, statusCode: 301 } }]))
  },
  nitro: { prerender: { routes: [...ROUTES, ...Object.keys(REDIRECTS), ...Object.keys(MOVED), '/sitemap.xml', '/docs-search.json'], crawlLinks: true, failOnError: true } },
  compatibilityDate: '2026-11-01'
})
