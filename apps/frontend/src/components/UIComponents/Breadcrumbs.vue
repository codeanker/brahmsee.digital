<script setup lang="ts">
import { ChevronRightIcon, HomeIcon } from '@heroicons/vue/24/outline'

import { useBreadcrumbs } from '@/composables/useBreadcrumbs'

const breadcrumbs = useBreadcrumbs()
</script>

<template>
  <div class="flex items-center text-primary-700 dark:text-primary-400 text-sm gap-x-1">
    <RouterLink
      :to="{ name: 'Dashboard' }"
      aria-label="Startseite"
    >
      <HomeIcon class="w-4 h-4" />
    </RouterLink>

    <template
      v-for="(breadcrumb, index) of breadcrumbs"
      :key="index"
    >
      <ChevronRightIcon class="w-4 h-4 text-gray-400" />
      <RouterLink :to="breadcrumb.to">
        {{ breadcrumb.text }}
      </RouterLink>
    </template>
  </div>
</template>
