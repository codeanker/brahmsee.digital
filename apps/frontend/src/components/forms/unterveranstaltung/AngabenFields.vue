<script setup lang="ts">
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import { dayjs } from '@codeanker/helpers'
import type { Angaben } from './angaben'

const { meldezeitraum } = defineProps<{
  /** Meldezeitraum der Hauptveranstaltung, davor und danach kann sich niemand anmelden */
  meldezeitraum: { meldebeginn: Date; meldeschluss: Date }
  /** Steht unter den Plätzen */
  hinweis?: string
}>()

const form = defineModel<Angaben>({ required: true })

function setMeldebeginn(value: Date | null) {
  form.value.meldebeginn = value
    ? new Date(Math.max(dayjs(value).startOf('day').valueOf(), meldezeitraum.meldebeginn.getTime()))
    : undefined
}
/** Am Tag des Meldeschlusses kann man sich noch anmelden */
function setMeldeschluss(value: Date | null) {
  form.value.meldeschluss = value
    ? new Date(Math.min(dayjs(value).endOf('day').valueOf(), meldezeitraum.meldeschluss.getTime()))
    : undefined
}
</script>

<template>
  <div class="grid grid-cols-1 gap-x-3.5 gap-y-4 sm:grid-cols-2">
    <div>
      <BasicInputNumber
        v-model="form.maxTeilnehmende"
        required
        label="Plätze"
        placeholder="0"
        :min="0"
      />
      <p
        v-if="hinweis"
        class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400"
      >
        {{ hinweis }}
      </p>
    </div>
    <BasicInputNumber
      v-model="form.teilnahmegebuehr"
      required
      label="Teilnahmebeitrag"
      placeholder="0,00 €"
      :min="0"
      :min-fraction-digits="2"
      :max-fraction-digits="2"
      suffix=" €"
    />
    <BasicDatepicker
      :model-value="form.meldebeginn"
      required
      label="Meldebeginn"
      placeholder="TT.MM.JJJJ"
      :enable-time-picker="false"
      :disabled-dates="{ to: meldezeitraum.meldebeginn, from: meldezeitraum.meldeschluss }"
      @update:model-value="(value: any) => setMeldebeginn(value)"
    />
    <BasicDatepicker
      :model-value="form.meldeschluss"
      required
      label="Meldeschluss"
      placeholder="TT.MM.JJJJ"
      :enable-time-picker="false"
      :disabled-dates="{ to: meldezeitraum.meldebeginn, from: meldezeitraum.meldeschluss }"
      @update:model-value="(value: any) => setMeldeschluss(value)"
    />
  </div>
</template>
