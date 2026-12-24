<script setup lang="ts">
import type { ContentSearchItem } from '@nuxt/ui'

interface Entry { id: string, title: string, titles: string[], level: number, content: string }

const { open } = useContentSearch()
const entries = shallowRef<Entry[]>([])
const status = ref<'idle' | 'loading' | 'ready' | 'failed'>('idle')

const isApi = (e: Entry) => e.id.startsWith('/docs/api/')
const toItem = (e: Entry): ContentSearchItem => ({
  label: e.title,
  prefix: e.titles.length ? `${e.titles.join(' > ')} >` : undefined,
  suffix: e.content,
  to: e.id,
  icon: e.level === 1 ? 'i-lucide-file' : 'i-lucide-hash',
  level: e.level,
  active: false
})
const isExact = (i: ContentSearchItem, term: string) => `${i.suffix} `.toLowerCase().includes(`${term.trim().toLowerCase()} `) && term.includes('/v1')
const group = (id: string, label: string, limit: number, match: (e: Entry) => boolean) => ({
  id,
  label,
  items: entries.value.filter(match).map(toItem),
  // Before anyone types, list only whole pages. A call typed in full comes first.
  postFilter: (term: string, items: ContentSearchItem[]) => term
    ? [...items].sort((a, b) => Number(isExact(b, term)) - Number(isExact(a, term))).slice(0, limit)
    : items.filter(i => i.level === 1)
})
const guides = computed(() => [
  group('pages', 'Pages', 6, e => !isApi(e) && e.level === 1),
  group('sections', 'Sections', 8, e => !isApi(e) && e.level > 1)
])
const api = computed(() => group('api', 'API reference', 8, isApi))
// Guides come before API calls, whose short names would otherwise win most searches. A path means the API is wanted.
const term = ref('')
const groups = computed(() => term.value.includes('/v1') ? [api.value, ...guides.value] : [...guides.value, api.value])

// The index is only worth downloading once someone searches.
async function load() {
  if (status.value === 'loading' || status.value === 'ready') return
  status.value = 'loading'
  try {
    entries.value = await $fetch<Entry[]>('/docs-search.json')
    status.value = 'ready'
  } catch {
    status.value = 'failed'
  }
}

watch(open, (isOpen) => { if (isOpen) load() })
onBeforeUnmount(() => { open.value = false })
</script>

<template>
  <UContentSearchButton label="Search docs" :collapsed="false" class="mr-2 hidden lg:inline-flex" />
  <UContentSearchButton label="Search docs" class="lg:hidden" />
  <UContentSearch
    v-model:search-term="term"
    title="Search docs"
    description="Search the guides and the API reference"
    placeholder="Search docs"
    :color-mode="false"
    :loading="status === 'loading'"
    :groups="groups"
    :fuse="{ resultLimit: 80 }"
    preserve-group-order
    :ui="{ itemLabelSuffix: 'text-muted' }"
  >
    <template #empty="{ searchTerm }">
      <div role="status">
        <template v-if="status === 'failed'">
          <p>Search didn't load. Try again.</p>
          <UButton class="mt-3" color="neutral" variant="outline" label="Try again" @click="load" />
        </template>
        <p v-else-if="status === 'ready'">No results for "{{ searchTerm }}"</p>
        <p v-else>Loading…</p>
      </div>
    </template>
  </UContentSearch>
</template>
