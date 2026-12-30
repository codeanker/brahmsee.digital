<script setup lang="ts">
import { computed } from 'vue'

import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import type { RouterOutput } from '@codeanker/api'
import { formatCurrency } from '@codeanker/helpers'
import { OHNE } from './groesse'

type Angebot = NonNullable<RouterOutput['unterveranstaltung']['publicGet']['tshirt']>

/** Größe wählen oder ohne T-Shirt fahren. Beides ist eine Antwort, ohne Auswahl geht es nicht weiter. */
const { angebot } = defineProps<{ angebot: Pick<Angebot, 'groessen' | 'text' | 'preis' | 'motivUrl' | 'bezeichnung'> }>()
const groesse = defineModel<string | undefined>({ required: true })

const optionen = computed(() => [
  ...angebot.groessen.map(({ id, name }) => ({ value: id, label: name })),
  { value: OHNE, label: 'Ohne T-Shirt' },
])
const hinweis = computed(() =>
  [angebot.preis > 0 && `Kostet ${formatCurrency(angebot.preis / 100)} zusätzlich zum Beitrag.`, angebot.text]
    .filter(Boolean)
    .join(' ')
)
</script>

<template>
  <div>
    <BasicSelect
      :model-value="groesse ?? ''"
      label="T-Shirt-Größe"
      required
      :options="optionen"
      @update:model-value="groesse = String($event)"
    />
    <p
      v-if="hinweis"
      class="mb-0 mt-1.5 text-[13px] leading-[18px] text-slate-600 dark:text-gray-400"
    >
      {{ hinweis }}
    </p>
    <img
      v-if="angebot.motivUrl"
      :src="angebot.motivUrl"
      :alt="`Motiv: ${angebot.bezeichnung}`"
      class="mt-2.5 max-h-40 rounded-lg border border-gray-200 object-contain dark:border-gray-700"
    />
  </div>
</template>
