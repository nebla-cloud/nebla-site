import { readFile } from 'node:fs/promises'
import { parse } from 'yaml'
import { buildApi } from '~~/scripts/api-model.mjs'

// The site is static, so this runs only in dev and while prerendering, from the project folder.
export async function loadDocsApi() {
  return buildApi(parse(await readFile('app/data/nebla/openapi.yaml', 'utf8')))
}
