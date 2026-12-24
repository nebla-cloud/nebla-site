// One API reference page's calls. The page reads it while prerendering, so the spec never reaches the browser.
export default defineEventHandler(async (event) => {
  const ops = (await loadDocsApi())[getRouterParam(event, 'resource') ?? '']
  if (!ops) throw createError({ statusCode: 404, statusMessage: 'No such resource' })
  return ops
})
