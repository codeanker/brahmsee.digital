<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/** Wie viele etwas nicht vertragen. Der Link führt zu ihren Namen. */
defineProps<{ anzahl: number; name: string; ziel?: RouteLocationRaw }>()
</script>

<template>
  <RouterLink
    v-if="ziel && anzahl > 0"
    :to="ziel"
    class="text-primary-700 underline dark:text-primary-400"
    :aria-label="`${anzahl} ${name}, Namen anzeigen`"
    >{{ anzahl }}</RouterLink
  >
  <span
    v-else
    :class="{ 'text-slate-600 dark:text-gray-400': anzahl === 0 }"
    >{{ anzahl }}</span
  >
</template>
