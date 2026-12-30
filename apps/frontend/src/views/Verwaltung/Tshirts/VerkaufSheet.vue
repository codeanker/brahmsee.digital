<script setup lang="ts">
import { rechneBestand, summe, type Mengen } from '@codeanker/api'
import { formatCurrency } from '@codeanker/helpers'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import Ergebnis from './Ergebnis.vue'
import MengenFelder from './MengenFelder.vue'
import type { Tshirts } from './useTshirts'

const { tshirts } = defineProps<{ tshirts: Tshirts }>()
const emit = defineEmits<{ close: [] }>()

const datum = ref(new Date())
const mengen = ref<Mengen>({})
const zeilen = rechneBestand(tshirts.groessen, tshirts.gruppen, tshirts.buchungen).map(({ groesse, frei }) => ({
  groesse,
  max: frei,
  hinweis: frei === 0 ? 'keine frei' : `noch ${frei} frei`,
}))
const stueck = computed(() => summe(mengen.value))
const preis = tshirts.angebot.preisVorOrt

const { mutate: speichern, isPending } = useSpeichern(
  () => apiClient.tshirt.verkauf.mutate({ veranstaltungId: tshirts.angebot.veranstaltungId, datum: datum.value, mengen: mengen.value }),
  {
    laedt: [['tshirt']],
    erfolg: 'Verkauf eingetragen',
    fehler: 'Der Verkauf konnte nicht gespeichert werden.',
    danach: () => emit('close'),
  }
)
</script>

<template>
  <FormSheet
    title="Verkauf eintragen"
    description="Trage ein, was am Infostand verkauft wurde. Vorbestellte T-Shirts bleiben zurückgelegt."
    :saving="isPending"
    :disabled="stueck === 0"
    @submit="speichern()"
    @close="emit('close')"
  >
    <BasicDatepicker
      v-model="datum"
      label="Verkauft am"
      required
      :enable-time-picker="false"
    />
    <MengenFelder
      v-model="mengen"
      titel="Verkaufte Menge je Größe"
      :zeilen="zeilen"
    />
    <Ergebnis
      :text="`${stueck} Stück zu ${formatCurrency(preis, false, true)}`"
      :wert="formatCurrency(stueck * preis, false, true)"
    />
  </FormSheet>
</template>
