<script setup lang="ts">
import { ValidateForm } from '@codeanker/validation'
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

import { useFenster } from '@/composables/useFenster'

/** Fenster in der Mitte, auf dem Smartphone unten am Rand. Offen, solange es eingebunden ist. Formulare nehmen `FormDialog`. */
defineProps<{
  title: string
  description?: string
  /** 500 statt 820 px, wenn weder Tabelle noch zwei Spalten im Fenster stehen */
  schmal?: boolean
  /** Inhalt und Knöpfe stehen in einem Formular, das vor `submit` geprüft wird */
  formular?: boolean
}>()
const emit = defineEmits<{ close: []; submit: [] }>()

const { fokusInsErsteFeld, bleibOffen, escapeImDatum } = useFenster()
</script>

<template>
  <DialogRoot
    :open="true"
    @update:open="emit('close')"
  >
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-modal bg-primary-950/40" />
      <DialogContent
        class="fenster fixed left-1/2 top-1/2 z-modal flex max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-3xl bg-white text-primary-950 shadow-xl focus:outline-none dark:bg-dark-primary dark:text-gray-200"
        :class="schmal ? 'max-w-[500px]' : 'max-w-[820px]'"
        @open-auto-focus="fokusInsErsteFeld"
        @interact-outside="bleibOffen"
        @escape-key-down="(event) => escapeImDatum(event, () => emit('close'))"
      >
        <div class="flex shrink-0 items-start justify-between gap-3 px-5 pb-4 pt-6 sm:px-7">
          <div class="min-w-0">
            <DialogTitle class="mb-0 text-xl font-bold">{{ title }}</DialogTitle>
            <DialogDescription
              class="mb-0 text-gray-600 dark:text-gray-400"
              :class="{ 'sr-only': !description }"
              >{{ description ?? title }}</DialogDescription
            >
          </div>
          <DialogClose
            class="shrink-0 rounded-lg border border-gray-200 p-2 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
            aria-label="Schließen"
          >
            <XMarkIcon class="size-5" />
          </DialogClose>
        </div>
        <component
          :is="formular ? ValidateForm : 'div'"
          class="flex min-h-0 grow flex-col"
          v-on="formular ? { submit: () => emit('submit') } : {}"
        >
          <!-- Der Innenabstand oben und unten lässt Platz für den Fokusrand des ersten und letzten Felds -->
          <div
            class="flex min-h-0 grow flex-col gap-4 overflow-y-auto px-5 pt-0.5 sm:px-7 [&>*]:shrink-0"
            :class="$slots.aktionen ? 'pb-0.5' : 'pb-6'"
          >
            <slot />
          </div>
          <div
            v-if="$slots.aktionen"
            class="fenster-knoepfe flex shrink-0 flex-wrap items-center justify-end gap-2 px-5 pb-6 pt-5 sm:px-7"
          >
            <slot name="aktionen" />
          </div>
        </component>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
