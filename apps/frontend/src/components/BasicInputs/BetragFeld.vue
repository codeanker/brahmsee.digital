<script setup lang="ts">
import { ref, watch } from 'vue'

import { leseEuro, schreibeEuro } from '@/helpers/leseEuro'

/** Kleines Feld für einen Betrag in einer Tabelle, gespeichert als ganze Cent. Unlesbares fällt auf den alten Wert zurück. */
const { sofort = false, breite = '!w-[78px]' } = defineProps<{
  /** Beschreibt das Feld für Screenreader, die Überschrift steht über der Spalte */
  label: string
  disabled?: boolean
  /** Meldet jeden Tastendruck, wenn sich beim Tippen schon Summen ändern sollen */
  sofort?: boolean
  /** Hebt einen Wert hervor, der von der Regel abweicht */
  abweichend?: boolean
  /** Tailwind-Klasse */
  breite?: string
}>()
const model = defineModel<number>({ required: true })

const text = ref('')
watch(
  model,
  (cent) => {
    // Beim Tippen bleibt stehen, was im Feld steht
    if (leseEuro(text.value) !== cent) text.value = schreibeEuro(cent)
  },
  { immediate: true }
)
function melden(wert: string) {
  const cent = leseEuro(wert)
  if (cent !== null && cent !== model.value) model.value = cent
}
function eingabe(event: Event) {
  text.value = (event.target as HTMLInputElement).value
  if (sofort) melden(text.value)
}
function fertig() {
  melden(text.value)
  text.value = schreibeEuro(leseEuro(text.value) ?? model.value)
}
</script>

<template>
  <input
    :value="text"
    type="text"
    inputmode="decimal"
    autocomplete="off"
    :aria-label="label"
    :disabled="disabled"
    :class="[
      breite,
      abweichend
        ? '!border-red-800 !bg-yellow-50 dark:!border-yellow-600 dark:!bg-yellow-950'
        : '!border-slate-300 !bg-white dark:!border-gray-600 dark:!bg-transparent',
    ]"
    class="tabellenfeld !h-8 !rounded-md !px-2 !py-0 !text-right !text-base tabular-nums"
    @input="eingabe"
    @change="fertig"
    @keydown.enter.prevent="fertig"
    @focus="($event.target as HTMLInputElement).select()"
  />
</template>
