<script setup lang="ts">
import type { FunctionalComponent } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

defineProps<{
  tabs: {
    name: string
    icon: FunctionalComponent
    to: RouteLocationRaw
  }[]
}>()
</script>

<template>
  <nav
    class="flex overflow-x-auto border-b border-gray-300 dark:border-gray-700 gap-x-5 mb-6"
    aria-label="Bereiche"
  >
    <RouterLink
      v-for="tab in tabs"
      :key="tab.name"
      :to="tab.to"
      class="whitespace-nowrap border-b-2 border-transparent py-2 px-3 flex items-center gap-x-2 text-gray-500 dark:text-gray-400 hover:text-primary-700"
      active-class="font-semibold text-primary-700 dark:text-primary-400 border-primary-700"
    >
      <component
        :is="tab.icon"
        class="size-5"
        aria-hidden="true"
      />
      {{ tab.name }}
    </RouterLink>
  </nav>
</template>
