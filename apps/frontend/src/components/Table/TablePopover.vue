<script setup lang="ts">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'

defineProps<{
  align?: 'start' | 'end'
  label: string
  active?: boolean
  /** Auslöser als Text ohne Fläche */
  plain?: boolean
  disabled?: boolean
}>()

const open = defineModel<boolean>('open', { default: false })

// Der Kalender hängt außerhalb des Popovers. Ein Klick darin darf den Filter nicht schließen.
function onInteractOutside(event: Event) {
  const target = (event as CustomEvent<{ originalEvent: Event }>).detail.originalEvent.target
  if (target instanceof Element && target.closest('.dp__outer_menu_wrap, .dp__menu')) {
    event.preventDefault()
  }
}
</script>

<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger
      type="button"
      :aria-label="label"
      :title="label"
      :disabled="disabled"
      class="inline-flex items-center gap-x-2 rounded-lg px-3 py-2 leading-5 font-medium whitespace-nowrap transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-700 disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline dark:disabled:text-gray-500"
      :class="
        plain
          ? 'text-primary-700 dark:text-primary-400 hover:underline'
          : active || open
            ? 'text-primary-800 dark:text-primary-200 bg-primary-200 dark:bg-primary-800'
            : 'text-primary-800 dark:text-primary-200 bg-primary-100 hover:bg-primary-200 dark:bg-primary-950 dark:hover:bg-primary-900'
      "
    >
      <slot name="trigger" />
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent
        :align="align ?? 'start'"
        :side-offset="6"
        :collision-padding="12"
        class="z-popover w-80 max-w-[calc(100vw-24px)] rounded-lg border border-gray-200 bg-white p-4 text-primary-950 shadow-lg dark:border-gray-700 dark:bg-dark-secondary dark:text-gray-200"
        @interact-outside="onInteractOutside"
      >
        <slot />
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
