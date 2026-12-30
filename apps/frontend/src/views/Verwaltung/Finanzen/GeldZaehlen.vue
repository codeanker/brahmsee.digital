<script setup lang="ts">
import { muenzen, scheine } from '@codeanker/api'
import { formatCent } from '@codeanker/helpers'

import ZahlFeld from '@/components/BasicInputs/ZahlFeld.vue'

/** Anzahl je Schein und Münze. Der Schlüssel ist der Wert in Cent. */
const stueck = defineModel<Record<string, number>>({ required: true })

const gruppen = [
  { name: 'Scheine', werte: scheine },
  { name: 'Münzen', werte: muenzen },
] as const
const nennwert = (cent: number) => (cent >= 100 ? `${cent / 100} €` : `${cent} Cent`)
const setze = (wert: number, anzahl: number) => (stueck.value = { ...stueck.value, [wert]: anzahl })
</script>

<template>
  <div class="grid grid-cols-2 gap-x-4 gap-y-5 sm:gap-x-7">
    <fieldset
      v-for="{ name, werte } in gruppen"
      :key="name"
      class="min-w-0"
    >
      <legend class="mb-1.5 font-semibold">{{ name }}</legend>
      <div
        v-for="wert in werte"
        :key="wert"
        class="grid grid-cols-[58px_52px_1fr] items-center gap-2 py-1 max-sm:grid-cols-[58px_1fr]"
      >
        <span
          class="whitespace-nowrap"
          aria-hidden="true"
          >{{ nennwert(wert) }}</span>
        <ZahlFeld
          :model-value="stueck[wert] ?? 0"
          :label="`Anzahl ${nennwert(wert)}`"
          :max="100000"
          breite="!w-full"
          sofort
          @update:model-value="(anzahl) => setze(wert, anzahl)"
        />
        <span class="text-right text-sm tabular-nums text-slate-600 dark:text-gray-400 max-sm:hidden">{{
          formatCent(wert * (stueck[wert] ?? 0))
        }}</span>
      </div>
    </fieldset>
  </div>
</template>
