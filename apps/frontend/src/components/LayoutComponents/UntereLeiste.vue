<script setup lang="ts">
import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

export interface LeistenPunkt {
  name: string
  icon: Component
  to: RouteLocationRaw
  /** Ohne Angabe entscheidet die Adresse */
  aktiv?: boolean
}

defineProps<{
  punkte: LeistenPunkt[]
  /** Hebt nur den Knopf „Menü“ hervor */
  menueOffen?: boolean
}>()

defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <nav
    aria-label="Hauptmenü"
    class="relative z-10 flex shrink-0 border-t border-gray-200 bg-white px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 dark:border-gray-700 dark:bg-dark-primary"
  >
    <RouterLink
      v-for="{ name, icon, to, aktiv } in punkte"
      :key="name"
      v-slot="{ href, navigate, isActive }"
      :to="to"
      custom
    >
      <a
        :href="href"
        :aria-current="(aktiv ?? isActive) && !menueOffen ? 'page' : undefined"
        class="leisten-punkt"
        @click="navigate"
      >
        <span>
          <component
            :is="icon"
            class="size-[22px]"
            aria-hidden="true"
          />
        </span>
        {{ name }}
      </a>
    </RouterLink>
    <slot />
  </nav>
</template>

<style lang="scss">
.leisten-punkt {
  @apply flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-[3px] text-xs font-medium text-slate-600 dark:text-gray-400;

  > span {
    @apply flex rounded-full px-4 py-[3px];
  }

  &[aria-current='page'],
  &[aria-expanded='true'] {
    @apply font-[650] text-primary-800 dark:text-primary-300;

    > span {
      @apply bg-primary-100 dark:bg-primary-950;
    }
  }
}
</style>
