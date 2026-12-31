<script setup lang="ts">
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'
import { useTemplateRef, type ComponentPublicInstance } from 'vue'

defineProps<{
  items: {
    name: string
    /** Öffnet einen Link in einem neuen Tab */
    href?: string
    onSelect?: () => void
    danger?: boolean
  }[]
}>()

const knopf = useTemplateRef<ComponentPublicInstance>('knopf')

/** Öffnet der Eintrag ein Fenster, merkt es sich den Knopf und gibt ihm beim Schließen den Fokus zurück */
function ausfuehren(aktion?: () => void) {
  ;(knopf.value?.$el as HTMLElement | undefined)?.focus?.()
  aktion?.()
}
</script>

<template>
  <!-- Nicht modal, damit ein Eintrag einen Dialog öffnen kann -->
  <DropdownMenuRoot :modal="false">
    <DropdownMenuTrigger
      ref="knopf"
      as-child
    >
      <slot />
    </DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent
        align="end"
        :side-offset="6"
        class="z-popover max-h-[min(400px,var(--reka-dropdown-menu-content-available-height))] min-w-48 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-700 dark:bg-gray-900"
      >
        <DropdownMenuItem
          v-for="{ name, href, onSelect, danger } in items"
          :key="name"
          :as="href ? 'a' : 'div'"
          :href="href"
          :target="href && '_blank'"
          :rel="href && 'noopener noreferrer'"
          class="block cursor-pointer rounded-md px-3 py-2 outline-none data-[highlighted]:bg-primary-50 dark:data-[highlighted]:bg-gray-800"
          :class="danger ? 'text-danger-600 dark:text-danger-400' : 'text-primary-950 dark:text-gray-200'"
          @select="ausfuehren(onSelect)"
        >
          {{ name }}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
