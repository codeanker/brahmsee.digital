<script setup lang="ts">
import type { Component } from 'vue'
import type { RouteLocationNamedRaw } from 'vue-router'

import { useIsCurrent } from './useIsCurrent'
import Badge from '@/components/UIComponents/Badge.vue'

export interface SidebarItem {
  type: 'SidebarItem'
  name: string
  icon: Component
  route: RouteLocationNamedRaw
  visible?: boolean
  /** Überschrift über den Unterpunkten, etwa der Name der geöffneten Veranstaltung */
  childrenTitle?: string
  children?: SidebarChild[]
}

export interface SidebarChild {
  name: string
  icon: Component
  /** Steht auf dem Smartphone schon in der Leiste am unteren Rand */
  inLeiste?: boolean
  route: RouteLocationNamedRaw
  badge?: string
  badgeTitle?: string
  /** Weitere Routen, bei denen dieser Unterpunkt als geöffnet gilt */
  activeFor?: string[]
}

export interface DividerItem {
  type: 'DividerItem'
  name: string
  visible?: boolean
}

defineProps<{
  navigation: Array<SidebarItem | DividerItem>
}>()

const isCurrent = useIsCurrent()

function isItemActive(item: SidebarItem) {
  return isCurrent(item) || (item.children?.length ?? 0) > 0
}
</script>

<template>
  <nav
    class="flex flex-col"
    aria-label="Hauptmenü"
  >
    <template
      v-for="item in navigation.filter((i) => i.visible)"
      :key="item.type + item.name"
    >
      <div
        v-if="item.type === 'DividerItem'"
        class="pt-[22px] pb-1.5 px-2 text-sm font-[650]"
      >
        {{ item.name }}
      </div>
      <template v-else>
        <RouterLink
          :to="item.route"
          class="flex items-center gap-x-3 px-2 py-[9px] 3xl:py-[11px] max-md:py-3.5 max-md:text-lg rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-all"
          :class="{ 'text-primary-700 dark:text-primary-400': isItemActive(item) }"
        >
          <component
            :is="item.icon"
            class="size-5 3xl:size-[22px] shrink-0"
            aria-hidden="true"
          />
          {{ item.name }}
        </RouterLink>

        <div v-if="item.children?.length">
          <div class="pl-10 pr-2 py-1 text-sm font-[650]">
            {{ item.childrenTitle }}
          </div>
          <ul class="relative">
            <!-- Linie an der Seite -->
            <li
              class="absolute left-[17px] inset-y-1 w-0.5 rounded-full bg-primary-200 dark:bg-gray-600"
              aria-hidden="true"
            />
            <li
              v-for="child in item.children"
              :key="child.name"
              :class="{ 'max-md:hidden': child.inLeiste }"
            >
              <RouterLink
                :to="child.route"
                :aria-current="isCurrent(child) ? 'page' : undefined"
                class="relative flex items-center justify-between gap-x-2 pl-10 pr-2 py-2 3xl:py-2.5 max-md:py-[11px] max-md:text-lg rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-all"
                :class="{ 'font-semibold text-primary-700 dark:text-primary-400': isCurrent(child) }"
              >
                <span
                  v-if="isCurrent(child)"
                  class="absolute left-[14px] size-2 rounded-full bg-primary-700 dark:bg-primary-400"
                  aria-hidden="true"
                />
                {{ child.name }}
                <Badge
                  v-if="child.badge"
                  :title="child.badgeTitle"
                  color="warning"
                  class="-my-0.5 3xl:h-7"
                  :text="child.badge"
                />
              </RouterLink>
            </li>
          </ul>
        </div>
      </template>
    </template>
  </nav>
</template>
