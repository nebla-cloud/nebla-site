import { queryCollectionSearchSections } from '@nuxt/content/server'
import type { ApiField } from '~~/scripts/api-model.mjs'
import { API_RESOURCES } from '~~/scripts/routes.mjs'

const names = (fields: ApiField[]): string[] => fields.flatMap(f => [f.name, ...names(f.children)])

// Everything the docs search looks through: each section of each guide, then each API page and call.
export default defineEventHandler(async (event) => {
  const sections = await queryCollectionSearchSections(event, 'docs')
  // A page comes as two entries, its description and the text under its title. Search shows them as one.
  const guides = sections.filter(s => s.level > 1 || !s.id.includes('#')).map((s) => {
    const intro = s.level === 1 && sections.find(o => o.level === 1 && o.id.startsWith(`${s.id}#`))
    return intro ? { ...s, title: intro.title, content: `${s.content} ${intro.content}`.trim() } : s
  })
  const ops = await loadDocsApi()
  const api = API_RESOURCES.flatMap(({ slug, title }) => {
    const page = `/docs/api/${slug}`
    const pageTitle = `${title} API`
    return [
      { id: page, title: pageTitle, titles: [], level: 1, content: `API calls for ${title}.` },
      ...ops[slug]!.map(op => ({
        id: `${page}#${op.anchor}`,
        title: op.summary,
        titles: [pageTitle],
        level: 2,
        content: [`${op.method} ${op.path}`, ...new Set(names([...op.params, ...op.body]))].join(' ')
      }))
    ]
  })
  return [...guides, ...api]
})
