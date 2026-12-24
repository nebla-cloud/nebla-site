import { API_RESOURCES } from '~~/scripts/routes.mjs'

export const DOCS_GROUPS = ['Get started', 'Use Nebla', 'Run Nebla', 'Tools', 'API reference', 'Help'] as const

const API = 'API reference'
const apiPages = API_RESOURCES.map(r => ({ path: `/docs/api/${r.slug}`, title: `${r.title} API`, label: r.title, group: API, child: true }))

// Every docs page in sidebar order, grouped for the sidebar. The generated API pages follow the API overview, and
// the sidebar lists them only while you're in that section.
export async function useDocsNav() {
  const route = useRoute()
  const { data } = await useAsyncData('docs-nav', () =>
    queryCollection('docs').select('path', 'title', 'group', 'stem').order('stem', 'ASC').all()
  )
  const pages = computed(() => (data.value ?? []).flatMap(({ path, title, group }) => {
    const page = { path, title, label: path === '/docs/api' ? 'Overview' : title, group: group as string, child: false }
    return path === '/docs/api' ? [page, ...apiPages] : [page]
  }))
  const inApi = computed(() => /^\/docs\/api(\/|$)/.test(route.path))
  const groups = computed(() => DOCS_GROUPS.map(g => ({ label: g, pages: pages.value.filter(p => p.group === g && (!p.child || inApi.value)) })))
  return { pages, groups }
}
