<script setup lang="ts">
import { ChevronRightIcon, HomeIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const breadcrumbs = computed(() =>
  route.matched
    .map((match) => {
      const metaBreadcrumbs = match.meta.breadcrumbs
      if (!metaBreadcrumbs) return []

      return metaBreadcrumbs
        .map((crumb) => {
          if (typeof crumb === 'function') {
            return crumb(route)
          }

          return crumb
        })
        .map((crumb) => ({
          to: match,
          ...crumb,
        }))
    })
    .filter((breadcrumb) => {
      return breadcrumb !== undefined && breadcrumb !== null
    })
    .flat()
)
</script>

<template>
  <div class="hidden lg:flex items-center text-primary-700 dark:text-primary-400 text-sm gap-x-1">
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
