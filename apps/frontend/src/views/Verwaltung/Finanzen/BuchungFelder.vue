<script setup lang="ts">
import { computed } from 'vue'

import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import type { BuchungForm } from './buchungForm'
import { postenOptionen, zahlwegOptionen, type Bereich } from './useFinanzen'

const { bereiche, einnahme } = defineProps<{
  /** Fehlt, solange die Finanzen laden */
  bereiche?: Bereich[]
  einnahme?: boolean
}>()
const posten = computed(() => postenOptionen(bereiche))
const form = defineModel<BuchungForm>({ required: true })

const heute = new Date()
const steuer = [
  { value: 'keine', label: 'Keine' },
  { value: 7, label: '7 %' },
  { value: 19, label: '19 %' },
]
/** Auslegen lassen sich nur Ausgaben */
const zahlwege = computed(() => zahlwegOptionen.filter(({ value }) => !einnahme || value !== 'AUSGELEGT'))
</script>

<template>
  <Hinweis
    v-if="bereiche && posten.length === 0"
    art="warnung"
  >
    Zum Buchen fehlt noch ein Posten. Lege zuerst die
    <RouterLink
      :to="{ name: 'Finanzen Kalkulation' }"
      class="font-medium underline"
      >Kalkulation</RouterLink
    >
    an.
  </Hinweis>
  <BasicInput
    v-model="form.betreff"
    label="Betreff"
    :maxlength="200"
    required
  />
  <div class="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
    <GeldFeld
      v-model="form.betrag"
      label="Betrag"
      required
    />
    <BasicSelect
      v-model="form.umsatzsteuer"
      label="Umsatzsteuer"
      :options="steuer"
    />
    <BasicDatepicker
      v-model="form.datum"
      label="Datum"
      text-input
      required
      :enable-time-picker="false"
      :disabled-dates="{ from: heute }"
      class="max-sm:col-span-2"
    />
  </div>
  <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-[1.2fr_1fr]">
    <BasicSelect
      v-model="form.postenId"
      label="Posten"
      :options="posten"
      required
    />
    <BasicSelect
      v-model="form.zahlweg"
      label="Bezahlt über"
      :options="zahlwege"
      required
    />
  </div>
</template>
