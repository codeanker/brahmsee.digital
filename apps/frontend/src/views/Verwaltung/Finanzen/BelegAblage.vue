<script setup lang="ts">
import { ArrowUpTrayIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { ref, useTemplateRef } from 'vue'
import { toast } from 'vue-sonner'

import Button from '@/components/UIComponents/Button.vue'

/** Fläche, auf die Fotos und PDF gezogen werden können, mit Knopf für die Auswahl */
const { mehrere } = defineProps<{ titel: string; text: string; knopf: string; mehrere?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ dateien: [File[]] }>()

const feld = useTemplateRef('feld')
const darueber = ref(false)
const hoechstens = 20_000_000

function nimm(liste: FileList | null | undefined) {
  const alle = Array.from(liste ?? []).slice(0, mehrere ? undefined : 1)
  const passend = alle.filter((datei) => datei.size <= hoechstens && (/^image\/|\/pdf$/.test(datei.type) || /\.hei[cf]$/i.test(datei.name)))
  if (passend.length < alle.length) toast.error('Belege gehen als Foto oder PDF mit höchstens 20 MB.')
  if (passend.length > 0) emit('dateien', passend)
}
function gewaehlt(event: Event) {
  const eingabe = event.target as HTMLInputElement
  nimm(eingabe.files)
  // Dieselbe Datei soll sich noch einmal wählen lassen
  eingabe.value = ''
}
function abgelegt(event: DragEvent) {
  darueber.value = false
  nimm(event.dataTransfer?.files)
}
defineExpose({ oeffnen: () => feld.value?.click() })
</script>

<template>
  <div
    class="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border-2 border-dashed px-6 py-5"
    :class="
      darueber
        ? 'border-primary-700 bg-primary-100 dark:bg-primary-900'
        : 'border-primary-700/50 bg-primary-50 dark:border-primary-700 dark:bg-primary-950'
    "
    @dragover.prevent="darueber = true"
    @dragleave="darueber = false"
    @drop.prevent="abgelegt"
  >
    <ArrowUpTrayIcon
      class="size-7 shrink-0 text-primary-700 dark:text-primary-400"
      aria-hidden="true"
    />
    <span class="min-w-40 grow basis-0 break-words">
      <span class="block font-semibold">{{ titel }}</span>
      <span class="block text-sm text-slate-600 dark:text-gray-400">{{ text }}</span>
    </span>
    <Button
      color="outline"
      class="flex items-center"
      :disabled="disabled"
      @click="feld?.click()"
    >
      <PlusIcon class="size-5" />
      <span>{{ knopf }}</span>
    </Button>
    <input
      ref="feld"
      type="file"
      accept="image/*,application/pdf,.heic,.heif"
      class="!hidden"
      :multiple="mehrere"
      :aria-label="knopf"
      @change="gewaehlt"
    />
  </div>
</template>
