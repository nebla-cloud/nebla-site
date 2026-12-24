<script setup lang="ts">
import { API_RESOURCES } from '~~/scripts/routes.mjs'

const route = useRoute()
const path = route.path.replace(/\/$/, '') || '/docs'
const { data: page } = await useAsyncData(`docs-${path}`, () => queryCollection('docs').path(path).first())
if (!page.value) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
usePageSeo(path === '/docs' ? 'Nebla docs' : `${page.value.title} | Nebla docs`, page.value.description)

const toc = computed(() => page.value?.body?.toc?.links ?? [])
const api = API_RESOURCES.filter(r => r.guide === path && path !== '/docs/api')
</script>

<template>
  <DocsShell v-if="page" :path="path" :title="page.title" :group="page.group" :toc="toc">
    <ContentRenderer :value="page" />
    <p v-if="api.length" class="mt-10 text-sm text-toned">
      In the API reference:
      <template v-for="(r, i) in api" :key="r.slug">
        <span v-if="i">, </span><NuxtLink :to="`/docs/api/${r.slug}`">{{ r.title }}</NuxtLink>
      </template>
    </p>
  </DocsShell>
</template>
