<script setup lang="ts">
import type { FunctionalComponent } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import Badge from './Badge.vue'

defineProps<{
  tabs: {
    name: string
    icon: FunctionalComponent
    to: RouteLocationRaw
    count?: number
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
      class="whitespace-nowrap border-b-2 border-transparent h-[46px] px-0.5 flex items-center gap-x-2 font-medium text-slate-600 dark:text-gray-400 hover:text-primary-700 [&.router-link-active]:border-primary-700 [&.router-link-active]:font-semibold [&.router-link-active]:text-primary-700 dark:[&.router-link-active]:border-primary-400 dark:[&.router-link-active]:text-primary-400"
    >
      <component
        :is="tab.icon"
        class="size-[18px]"
        aria-hidden="true"
      />
      {{ tab.name }}
      <Badge
        v-if="tab.count !== undefined"
        :text="String(tab.count)"
      />
    </RouterLink>
  </nav>
</template>
