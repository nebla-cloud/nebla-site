<script setup lang="ts">
import type { ApiOp } from '~~/scripts/api-model.mjs'

const props = defineProps<{ op: ApiOp }>()
const sections = computed(() => [
  { title: 'Path', fields: props.op.params.filter(p => p.in === 'path') },
  { title: 'Query', fields: props.op.params.filter(p => p.in === 'query') },
  { title: 'Headers', fields: props.op.params.filter(p => p.in === 'header') },
  { title: 'Body', fields: props.op.body }
].filter(s => s.fields.length))
</script>

<template>
  <section class="mt-12 border-t border-default pt-8">
    <h2 :id="op.anchor" class="mb-3 text-2xl font-bold text-highlighted">
      <a :href="`#${op.anchor}`">{{ op.summary }}</a>
    </h2>
    <p class="mb-4 flex items-baseline gap-3 font-mono text-sm">
      <span class="rounded border border-accented px-1.5 py-0.5 text-xs font-semibold text-highlighted">{{ op.method }}</span>
      <span class="min-w-0 break-all text-toned">{{ op.path }}</span>
    </p>
    <p v-if="op.description" class="mb-4">{{ op.description }}</p>

    <div v-for="s in sections" :key="s.title" class="mb-6">
      <h3 class="mb-1 font-semibold text-highlighted">{{ s.title }}</h3>
      <ApiFields :fields="s.fields" show-required />
    </div>
    <p v-if="op.raw" class="mb-6">The body is raw bytes, sent as <code class="font-mono text-sm">application/octet-stream</code>.</p>

    <h3 class="mb-1 font-semibold text-highlighted">Example</h3>
    <ProsePre :code="op.curl" language="sh"><code>{{ op.curl }}</code></ProsePre>

    <div v-for="s in op.successes" :key="s.status" class="mt-6">
      <h3 class="mb-1 font-semibold text-highlighted">Response {{ s.status }}</h3>
      <p class="text-sm text-toned">{{ s.description }}</p>
      <ApiFields v-if="s.fields.length" :fields="s.fields" />
    </div>
  </section>
</template>
