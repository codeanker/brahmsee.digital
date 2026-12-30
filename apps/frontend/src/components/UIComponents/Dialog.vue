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

/** Breiter Dialog in der Mitte, für Tabellen, die in eine Seitenblende nicht passen. Offen, solange er eingebunden ist. */
defineProps<{ title: string; description: string; /** Für Rückfragen ohne Tabelle */ schmal?: boolean }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <DialogRoot
    :open="true"
    @update:open="emit('close')"
  >
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-primary-950/40" />
      <DialogContent
        class="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[calc(100vw-24px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-3xl bg-white text-primary-950 shadow-xl focus:outline-none dark:bg-dark-primary dark:text-gray-200"
        :class="schmal ? 'max-w-[500px]' : 'max-w-[820px]'"
      >
        <div class="flex items-start justify-between gap-3 px-5 pb-4 pt-6 sm:px-7">
          <div>
            <DialogTitle class="mb-0 text-xl font-bold">{{ title }}</DialogTitle>
            <DialogDescription class="mb-0 text-slate-600 dark:text-gray-400">{{ description }}</DialogDescription>
          </div>
          <DialogClose
            class="shrink-0 rounded-lg border border-gray-200 p-2 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
            aria-label="Schließen"
          >
            <XMarkIcon class="size-5" />
          </DialogClose>
        </div>
        <div class="min-h-0 overflow-y-auto px-5 sm:px-7"><slot /></div>
        <div class="flex flex-wrap justify-end gap-2 px-5 pb-6 pt-5 sm:px-7"><slot name="aktionen" /></div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
