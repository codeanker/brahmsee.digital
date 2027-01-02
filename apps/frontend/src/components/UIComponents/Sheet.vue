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
import { computed, inject } from 'vue'
import { useRoute } from 'vue-router'

import { drawerSpalteKey } from './drawerSpalte'
import { useBildschirm } from '@/composables/useBildschirm'
import { useFenster } from '@/composables/useFenster'

defineProps<{
  title: string
  description?: string
}>()

const open = defineModel<boolean>('open', { required: true })

const { istBreit } = useBildschirm()
const route = useRoute()
const spalte = inject(drawerSpalteKey, undefined)
/** Neben Tabellen und Plänen steht der Drawer als Spalte, der Inhalt daneben bleibt bedienbar */
const alsSpalte = computed(() => istBreit.value && spalte !== undefined && !route.meta.detailseite)

const { fokusInsErsteFeld, bleibOffen, escapeImDatum } = useFenster()
const onInteractOutside = (event: Event) => (alsSpalte.value ? event.preventDefault() : bleibOffen(event))
</script>

<template>
  <DialogRoot
    v-if="!alsSpalte || spalte"
    :key="String(alsSpalte)"
    v-model:open="open"
    :modal="!alsSpalte"
  >
    <DialogPortal :to="alsSpalte && spalte ? spalte : undefined">
      <DialogOverlay class="fixed inset-0 z-modal bg-primary-950/40" />
      <DialogContent
        class="flex flex-col bg-white text-primary-950 focus:outline-none dark:bg-dark-primary dark:text-gray-200"
        :class="
          alsSpalte
            ? 'w-[480px] min-[1920px]:w-[520px] border-l border-gray-200 dark:border-gray-700'
            : 'fenster fixed inset-y-0 right-0 z-modal w-full max-w-[520px] shadow-xl sm:rounded-l-3xl'
        "
        @open-auto-focus="fokusInsErsteFeld"
        @interact-outside="onInteractOutside"
        @escape-key-down="(event) => escapeImDatum(event, () => (open = false))"
      >
        <div class="flex shrink-0 items-start justify-between gap-3 px-5 pb-4 pt-6 sm:px-7">
          <div>
            <DialogTitle class="mb-0 text-xl font-bold">{{ title }}</DialogTitle>
            <DialogDescription
              class="mb-0 text-gray-600 dark:text-gray-400"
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
