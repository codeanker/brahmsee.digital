<script setup lang="ts">
import { teilnehmendeNavigation } from './teilnehmendeNavigation'
</script>

<template>
  <nav
    aria-label="Hauptmenü"
    class="relative z-10 grid shrink-0 grid-cols-4 border-t border-gray-200 bg-white px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 dark:border-gray-700 dark:bg-dark-primary"
  >
    <RouterLink
      v-for="{ name, icon } in teilnehmendeNavigation"
      :key="name"
      v-slot="{ href, navigate, isActive }"
      :to="{ name }"
      custom
    >
      <a
        :href="href"
        :aria-current="isActive ? 'page' : undefined"
        class="flex min-h-12 flex-col items-center justify-center gap-[3px] text-xs"
        :class="isActive ? 'font-[650] text-primary-800 dark:text-primary-300' : 'font-medium text-slate-600 dark:text-gray-400'"
        @click="navigate"
      >
        <span
          class="flex rounded-full px-4 py-[3px]"
          :class="{ 'bg-primary-100 dark:bg-primary-950': isActive }"
        >
          <component
            :is="icon"
            class="size-[22px]"
            aria-hidden="true"
          />
        </span>
        {{ name }}
      </a>
    </RouterLink>
  </nav>
</template>
