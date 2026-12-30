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

defineProps<{
  title: string
  description?: string
}>()

const open = defineModel<boolean>('open', { required: true })

const { istBreit, istSmartphone } = useBildschirm()
const route = useRoute()
const spalte = inject(drawerSpalteKey, undefined)
/** Neben Tabellen und Plänen steht der Drawer als Spalte, der Inhalt daneben bleibt bedienbar */
const alsSpalte = computed(() => istBreit.value && spalte !== undefined && !route.meta.detailseite)

// Kalender und Auswahllisten hängen außerhalb der Blende. Ein Klick darin darf sie nicht schließen.
function onInteractOutside(event: Event) {
  if (alsSpalte.value) return event.preventDefault()
  const target = (event as CustomEvent<{ originalEvent: Event }>).detail.originalEvent.target
  if (target instanceof Element && target.closest('.dp__outer_menu_wrap, .dp__menu, [data-sonner-toaster]')) {
    event.preventDefault()
  }
}

const feld = 'input:not([type="hidden"], [type="file"], :disabled), textarea:not(:disabled), select:not(:disabled)'
/** Der Fokus beginnt im ersten Feld statt auf „Schließen“. Auf dem Smartphone würde sich sonst gleich die Tastatur öffnen. */
function onOpenAutoFocus(event: Event) {
  const erstes = istSmartphone.value ? null : (event.target as HTMLElement).querySelector<HTMLElement>(feld)
  if (!erstes) return
  event.preventDefault()
  erstes.focus()
}
</script>

<template>
  <DialogRoot
    v-if="!alsSpalte || spalte"
    :key="String(alsSpalte)"
    v-model:open="open"
    :modal="!alsSpalte"
  >
    <DialogPortal :to="alsSpalte && spalte ? spalte : undefined">
      <DialogOverlay class="fixed inset-0 z-50 bg-primary-950/40" />
      <DialogContent
        class="flex flex-col bg-white text-primary-950 focus:outline-none dark:bg-dark-primary dark:text-gray-200"
        :class="
          alsSpalte
            ? 'w-[440px] border-l border-gray-200 dark:border-gray-700'
            : 'fixed inset-y-0 right-0 z-50 w-full max-w-[520px] shadow-xl sm:rounded-l-3xl'
        "
        @open-auto-focus="onOpenAutoFocus"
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
