<script setup lang="ts">
defineProps<{
  title?: string
  description?: string
}>()
</script>

<template>
  <div class="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-6">
    <div>
      <h1 class="text-2xl font-bold tracking-tight mb-1">{{ title }}</h1>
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
