<script setup lang="ts">
import { useTemplateRef } from 'vue'

import { waehlbareBelege } from '@/helpers/belegdateien'

/** Unsichtbares Dateifeld, geöffnet über `oeffnen`. Auf dem Smartphone startet es auf Wunsch gleich die Kamera. */
const { kamera } = defineProps<{ kamera?: boolean }>()
const emit = defineEmits<{ datei: [File] }>()
const feld = useTemplateRef('feld')

function gewaehlt(event: Event) {
  const eingabe = event.target as HTMLInputElement
  const [datei] = waehlbareBelege(eingabe.files)
  // Dieselbe Datei soll sich noch einmal wählen lassen
  eingabe.value = ''
  if (datei) emit('datei', datei)
}
defineExpose({ oeffnen: () => feld.value?.click() })
</script>

<template>
  <input
    ref="feld"
    type="file"
    class="!hidden"
    :accept="kamera ? 'image/*' : 'image/*,application/pdf,.heic,.heif'"
    :capture="kamera ? 'environment' : undefined"
    :aria-label="kamera ? 'Beleg fotografieren' : 'Foto oder PDF auswählen'"
    @change="gewaehlt"
  />
</template>
