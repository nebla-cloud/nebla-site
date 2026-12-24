<script setup lang="ts">
import type { ApiOp } from '~~/scripts/api-model.mjs'
import { API_RESOURCES } from '~~/scripts/routes.mjs'
import nebla from '~/data/nebla/version.json'

const route = useRoute()
const resource = API_RESOURCES.find(r => r.slug === route.params.resource)
if (!resource) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
const { data: ops } = await useAsyncData(`docs-api-${resource.slug}`, () => $fetch<ApiOp[]>(`/docs-api/${resource.slug}`))

const title = `${resource.title} API`
usePageSeo(`${title} | Nebla docs`, `Every ${resource.title} call in the Nebla v${nebla.version} REST API, with its parameters, body, response and an example.`)
const toc = computed(() => (ops.value ?? []).map(o => ({ id: o.anchor, text: o.summary })))
</script>

<template>
  <DocsShell :path="`/docs/api/${resource.slug}`" :title="title" group="API reference" :toc="toc">
    <h1>{{ title }}</h1>
    <p>
      From Nebla v{{ nebla.version }}.
      <template v-if="resource.guide !== '/docs/api'">
        The <NuxtLink :to="resource.guide">guide</NuxtLink> explains how it works.
      </template>
      Send a project token with every request. The <NuxtLink to="/docs/api">API overview</NuxtLink> covers tokens, errors, pagination and actions.
    </p>
    <ApiOperation v-for="op in ops" :key="op.id" :op="op" />
  </DocsShell>
</template>
