<script setup lang="ts">
import { computed } from 'vue'

import type { DividerItem, SidebarItem } from './SidebarItems.vue'
import { useIsCurrent } from './useIsCurrent'

const { navigation } = defineProps<{ navigation: Array<SidebarItem | DividerItem> }>()

const isCurrent = useIsCurrent()

/** In einer Veranstaltung stehen hier ihre Bereiche, sonst die Punkte der obersten Ebene */
const punkte = computed(() => {
  const items = navigation.filter((item): item is SidebarItem => item.type === 'SidebarItem' && item.visible === true)
  return items.find(({ children }) => children?.length)?.children ?? items
})
</script>

<template>
  <nav aria-label="Hauptmenü">
    <ul class="flex flex-col items-center gap-3">
      <li
        v-for="punkt in punkte"
        :key="punkt.name"
        class="relative w-full"
      >
        <span
          v-if="isCurrent(punkt)"
          class="absolute -left-2.5 inset-y-1.5 w-1 rounded-r-full bg-primary-700 dark:bg-primary-400"
          aria-hidden="true"
        />
        <RouterLink
          :to="punkt.route"
          :aria-label="punkt.name"
          :title="punkt.name"
          :aria-current="isCurrent(punkt) ? 'page' : undefined"
          class="mx-auto flex size-10 items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
          :class="{ 'text-primary-700 dark:text-primary-400': isCurrent(punkt) }"
        >
          <component
            :is="punkt.icon"
            class="size-[22px]"
            aria-hidden="true"
          />
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>
