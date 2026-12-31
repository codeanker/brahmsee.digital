<script setup lang="ts">
import { computed } from 'vue'

import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import { dayjs } from '@codeanker/helpers'
import type { Angaben } from './angaben'

const { meldezeitraum, plaetzeZuerst } = defineProps<{
  /** Meldezeitraum der Hauptveranstaltung, davor und danach kann sich niemand anmelden */
  meldezeitraum: { meldebeginn: Date; meldeschluss: Date }
  /** Steht unter den Plätzen */
  hinweis?: string
  /** Beim Anlegen kommen erst Plätze und Beitrag, der Meldezeitraum ist schon vorgegeben */
  plaetzeZuerst?: boolean
}>()

const form = defineModel<Angaben>({ required: true })

const gruppen = computed(() => (plaetzeZuerst ? ['plaetze', 'zeitraum'] : ['zeitraum', 'plaetze']))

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
  <div class="felder-zeile">
    <template
      v-for="gruppe in gruppen"
      :key="gruppe"
    >
      <template v-if="gruppe === 'plaetze'">
        <BasicInputNumber
          v-model="form.maxTeilnehmende"
          required
          label="Plätze"
          placeholder="0"
          :hinweis="hinweis"
          :min="0"
        />
        <GeldFeld
          v-model="form.teilnahmegebuehr"
          required
          label="Teilnahmebeitrag"
        />
      </template>
      <template v-else>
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
      </template>
    </template>
  </div>
</template>
