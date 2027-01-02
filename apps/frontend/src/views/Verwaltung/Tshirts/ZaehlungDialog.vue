<script setup lang="ts">
import { rechneBestand, summe, type Mengen } from '@codeanker/api'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import Ergebnis from './Ergebnis.vue'
import MengenFelder from './MengenFelder.vue'
import type { Tshirts } from './useTshirts'

const { tshirts } = defineProps<{ tshirts: Tshirts }>()
const emit = defineEmits<{ close: [] }>()

const bestand = rechneBestand(tshirts.groessen, tshirts.gruppen, tshirts.buchungen)
const erwartet = bestand.reduce((n, { da }) => n + da, 0)
const gezaehlt = ref<Mengen>(Object.fromEntries(bestand.map(({ groesse, da }) => [groesse.id, Math.max(0, da)])))
const zeilen = bestand.map(({ groesse, da }) => ({ groesse, hinweis: `erwartet ${da}` }))
const unterschied = computed(() => {
  const stueck = summe(gezaehlt.value) - erwartet
  return stueck > 0 ? `${stueck} mehr als erwartet` : stueck < 0 ? `${-stueck} weniger als erwartet` : 'Wie erwartet'
})

const { mutate: speichern, isPending } = useSpeichern(
  () => apiClient.tshirt.zaehlung.mutate({ veranstaltungId: tshirts.angebot.veranstaltungId, gezaehlt: gezaehlt.value }),
  {
    laedt: [['tshirt']],
    erfolg: 'Bestand übernommen',
    fehler: 'Der Bestand konnte nicht gespeichert werden.',
    danach: () => emit('close'),
  }
)
</script>

<template>
  <FormDialog
    breit
    title="Bestand zählen"
    description="Zähle alles, was noch im Lager liegt, auch die gepackten Stapel. Gebucht wird nur der Unterschied."
    action="Übernehmen"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <MengenFelder
      v-model="gezaehlt"
      titel="Gezählt je Größe"
      :zeilen="zeilen"
    />
    <Ergebnis
      :text="unterschied"
      :wert="`${summe(gezaehlt)} Stück`"
    />
  </FormDialog>
</template>
