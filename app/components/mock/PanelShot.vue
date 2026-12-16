<script setup lang="ts">
// Real screenshots of the panel (light and dark), captured from the UI harness on demo data.
// Regenerate them with `pnpm capture:panel` when the panel's look changes, and update the heights here.
const SHOTS = {
  'create-server': { title: 'panel.example.com / Home lab / Servers / New', width: 1600, height: 1431, alt: 'Creating web-3 with Debian 13, the medium-4 server type and one SSH key. The summary shows the selected options and project quota.' },
  'server-detail': { title: 'panel.example.com / Home lab / Servers / web-1', width: 1600, height: 1277, alt: 'The overview for web-1 shows CPU, memory, network and disk graphs, IP addresses and recent activity.' },
  'server-list': { title: 'panel.example.com / Home lab / Servers', width: 1600, height: 1057, alt: 'Home lab has five running servers and one powered off. Each running server shows its IPv4 address and CPU use over the last hour.' }
} as const

const props = withDefaults(defineProps<{ shot: keyof typeof SHOTS, priority?: boolean }>(), { priority: false })
const s = computed(() => SHOTS[props.shot])
</script>

<template>
  <MockWindow :title="s.title">
    <img :src="`/screens/${shot}-light.webp`" :alt="s.alt" :width="s.width" :height="s.height" :loading="priority ? 'eager' : 'lazy'" :fetchpriority="priority ? 'high' : 'auto'" decoding="async" class="block h-auto w-full dark:hidden">
    <img :src="`/screens/${shot}-dark.webp`" :alt="s.alt" :width="s.width" :height="s.height" :loading="priority ? 'eager' : 'lazy'" decoding="async" class="hidden h-auto w-full dark:block">
  </MockWindow>
</template>
