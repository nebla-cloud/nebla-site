<script setup lang="ts">
import type { ApiField } from '~~/scripts/api-model.mjs'

defineProps<{ fields: ApiField[], showRequired?: boolean }>()
</script>

<template>
  <ul class="divide-y divide-default text-sm">
    <li v-for="f in fields" :key="f.name" class="py-2.5">
      <p class="flex flex-wrap items-baseline gap-x-2.5">
        <code class="font-mono font-semibold break-all text-highlighted">{{ f.name }}</code>
        <span class="text-muted">{{ f.type }}<template v-if="f.nullable">, can be null</template></span>
        <span v-if="showRequired && f.required" class="font-medium text-highlighted">required</span>
      </p>
      <p v-if="f.notes" class="mt-0.5 text-toned [overflow-wrap:anywhere]">{{ f.notes }}</p>
      <details v-if="f.children.length" class="mt-1.5">
        <summary class="cursor-pointer text-toned hover:text-highlighted">
          Fields of <span class="font-mono">{{ f.name }}</span>
        </summary>
        <div class="ml-1 border-l border-default pl-4">
          <ApiFields :fields="f.children" :show-required="showRequired" />
        </div>
      </details>
    </li>
  </ul>
</template>
