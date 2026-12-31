<script setup lang="ts">
import { rechneBestand, summe, type Mengen } from '@codeanker/api'
import { formatCent } from '@codeanker/helpers'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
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
  <FormDialog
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
      :text="`${stueck} Stück zu ${formatCent(preis)}`"
      :wert="formatCent(stueck * preis)"
    />
  </FormDialog>
</template>
