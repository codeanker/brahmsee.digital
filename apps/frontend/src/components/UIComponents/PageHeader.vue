<script setup lang="ts">
import { useSeitenkopf } from '@/composables/useRouteTitle'

defineProps<{
  title?: string
  description?: string
}>()

useSeitenkopf()
</script>

<template>
  <div class="flex flex-col md:flex-row md:flex-wrap md:items-start justify-between gap-4 mb-6">
    <div class="min-w-0 md:grow md:basis-80">
      <div class="flex flex-wrap items-center gap-x-3 mb-1">
        <h1 class="text-2xl font-bold tracking-tight mb-0">{{ title }}</h1>
        <slot name="badge" />
      </div>
      <p
        v-if="description"
        class="text-gray-500 dark:text-gray-400 max-w-3xl mb-0"
      >
        {{ description }}
      </p>
    </div>
    <div
      v-if="$slots.default"
      class="flex flex-wrap items-center gap-2 shrink-0"
    >
      <slot />
    </div>
  </div>
</template>
