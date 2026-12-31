<script setup lang="ts">
import { ref, watch } from 'vue'

/** Kleines Feld für eine ganze Zahl in einer Tabelle. 0 bleibt leer, gemeldet wird erst die fertige Eingabe. */
const {
  label,
  max = 500,
  sofort = false,
  nullZeigen = false,
  breite = '!w-[46px]',
} = defineProps<{
  /** Beschreibt das Feld für Screenreader, die Überschrift steht über der Spalte */
  label: string
  max?: number
  disabled?: boolean
  /** Meldet jeden Tastendruck, wenn sich beim Tippen schon Summen ändern sollen */
  sofort?: boolean
  nullZeigen?: boolean
  /** Tailwind-Klasse */
  breite?: string
}>()
const model = defineModel<number>({ required: true })

const alsText = (zahl: number) => (zahl === 0 && !nullZeigen ? '' : String(zahl))
const text = ref('')
const alsZahl = () => Math.min(max, Math.max(0, Math.trunc(Number(text.value)) || 0))
watch(
  model,
  (zahl) => {
    // Eine getippte 0 soll beim Schreiben nicht verschwinden
    if (text.value === '' || zahl !== alsZahl()) text.value = alsText(zahl)
  },
  { immediate: true }
)
function melden() {
  text.value = alsText(alsZahl())
  if (alsZahl() !== model.value) model.value = alsZahl()
}
function eingabe(event: Event) {
  text.value = (event.target as HTMLInputElement).value.replace(/\D/g, '')
  ;(event.target as HTMLInputElement).value = text.value
  if (sofort && alsZahl() !== model.value) model.value = alsZahl()
}
</script>

<template>
  <input
    :value="text"
    type="text"
    inputmode="numeric"
    autocomplete="off"
    :aria-label="label"
    :disabled="disabled"
    :class="breite"
    class="tabellenfeld !h-8 !rounded-md !border-slate-300 !bg-white !px-2.5 !py-0 !text-right !text-base tabular-nums dark:!border-gray-600 dark:!bg-transparent"
    @input="eingabe"
    @change="melden"
    @keydown.enter.prevent="melden"
    @focus="($event.target as HTMLInputElement).select()"
  />
</template>
