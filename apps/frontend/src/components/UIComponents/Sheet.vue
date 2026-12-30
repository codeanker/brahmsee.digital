<script setup lang="ts">
import { XMarkIcon } from '@heroicons/vue/24/outline'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui'

defineProps<{
  title: string
  description?: string
}>()

const open = defineModel<boolean>('open', { required: true })

// Kalender und Auswahllisten hängen außerhalb der Blende. Ein Klick darin darf sie nicht schließen.
function onInteractOutside(event: Event) {
  const target = (event as CustomEvent<{ originalEvent: Event }>).detail.originalEvent.target
  if (target instanceof Element && target.closest('.dp__outer_menu_wrap, .dp__menu, [data-sonner-toaster]')) {
    event.preventDefault()
  }
}
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-primary-950/40" />
      <DialogContent
        class="blende fixed inset-y-0 right-0 z-50 flex w-full max-w-[520px] flex-col bg-white text-primary-950 shadow-xl focus:outline-none dark:bg-dark-primary dark:text-gray-200 sm:rounded-l-3xl 2xl:max-w-[600px] 3xl:max-w-[720px]"
        @interact-outside="onInteractOutside"
      >
        <div class="flex shrink-0 items-start justify-between gap-3 px-7 pt-6 pb-4">
          <div>
            <DialogTitle class="mb-0 text-xl font-bold">{{ title }}</DialogTitle>
            <DialogDescription
              class="mb-0 text-gray-500 dark:text-gray-400"
              :class="{ 'sr-only': !description }"
            >
              {{ description ?? title }}
            </DialogDescription>
          </div>
          <DialogClose
            class="shrink-0 rounded-lg border border-gray-200 p-2 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
            aria-label="Schließen"
          >
            <XMarkIcon class="size-5" />
          </DialogClose>
        </div>
        <slot />
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
