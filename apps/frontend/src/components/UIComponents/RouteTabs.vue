<script setup lang="ts">
import type { FunctionalComponent } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import { nextTick, useTemplateRef, watch } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'

import Badge from './Badge.vue'

export type Reiter = {
  name: string
  icon?: FunctionalComponent
  to: RouteLocationRaw
  count?: number
}

const { tabs } = defineProps<{ tabs: Reiter[] }>()

const route = useRoute()
const leiste = useTemplateRef<HTMLElement>('leiste')
const inhalt = useTemplateRef<HTMLElement>('inhalt')

// Auf schmalen Bildschirmen passt nicht jeder Reiter in die Breite. Der offene steht immer in der Mitte.
function zentriere() {
  const aktiv = leiste.value?.querySelector<HTMLElement>('.router-link-active')
  if (!leiste.value || !aktiv) return
  leiste.value.scrollLeft = aktiv.offsetLeft - (leiste.value.clientWidth - aktiv.offsetWidth) / 2
}
watch(
  () => route.name,
  async () => {
    await nextTick()
    zentriere()
  }
)
// Schrift, Zahlen und gedrehte Bildschirme ändern die Breite auch später noch
useResizeObserver([leiste, inhalt], zentriere)
</script>

<template>
  <nav
    ref="leiste"
    class="relative overflow-x-auto border-b border-gray-300 dark:border-gray-700 mb-6"
    aria-label="Bereiche"
  >
    <div ref="inhalt" class="flex w-max gap-x-5">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.name"
      :to="tab.to"
      class="whitespace-nowrap border-b-2 border-transparent h-[46px] px-0.5 flex items-center gap-x-2 font-medium text-slate-600 dark:text-gray-400 hover:text-primary-700 [&.router-link-active]:border-primary-700 [&.router-link-active]:font-semibold [&.router-link-active]:text-primary-700 dark:[&.router-link-active]:border-primary-400 dark:[&.router-link-active]:text-primary-400"
    >
      <component
        :is="tab.icon"
        v-if="tab.icon"
        class="size-[18px]"
        aria-hidden="true"
      />
      {{ tab.name }}
      <Badge
        v-if="tab.count !== undefined"
        :text="String(tab.count)"
      />
    </RouterLink>
    </div>
  </nav>
</template>
