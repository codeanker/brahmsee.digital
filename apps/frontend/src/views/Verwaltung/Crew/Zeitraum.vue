<script setup lang="ts">
import { computed } from 'vue'

import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import NaechteWahl from '@/components/BasicInputs/NaechteWahl.vue'
import { tageVon } from '@/helpers/naechte'
import { naechteVon } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

/** Anreise, Abreise und die Übernachtungen dazwischen */
const { naechte } = defineProps<{ naechte: Date[] }>()
const zeitraum = defineModel<{ anreise: Date; abreise: Date; naechte: Date[] }>({ required: true })

const tage = computed(() => tageVon(naechte))
const optionen = (von: Date, bis: Date) =>
  tage.value
    .filter((tag) => von <= tag && tag <= bis)
    .map((tag) => ({ value: tag.getTime(), label: dayjs(tag).format('dddd, DD.MM.') }))

/** Mit einem neuen Zeitraum schläft die Person jede Nacht dazwischen hier */
const setze = (anreise: Date, abreise: Date) =>
  (zeitraum.value = { anreise, abreise, naechte: naechteVon(anreise, abreise) })
const anreise = computed({
  get: () => zeitraum.value.anreise.getTime(),
  set: (wert) => setze(new Date(wert), zeitraum.value.abreise),
})
const abreise = computed({
  get: () => zeitraum.value.abreise.getTime(),
  set: (wert) => setze(zeitraum.value.anreise, new Date(wert)),
})
/** Eine Nacht außerhalb des Zeitraums erweitert ihn */
const schlaeft = computed({
  get: () => zeitraum.value.naechte,
  set: (gewaehlt) => {
    const [erste, letzte] = [gewaehlt[0], gewaehlt.at(-1)]
    const morgen = letzte && tage.value[tage.value.findIndex((tag) => tag.getTime() === letzte.getTime()) + 1]
    zeitraum.value = {
      anreise: erste && erste < zeitraum.value.anreise ? erste : zeitraum.value.anreise,
      abreise: morgen && morgen > zeitraum.value.abreise ? morgen : zeitraum.value.abreise,
      naechte: gewaehlt,
    }
  },
})
</script>

<template>
  <div class="grid grid-cols-2 gap-3.5">
    <BasicSelect
      v-model="anreise"
      label="Anreise"
      :options="optionen(tage[0]!, zeitraum.abreise)"
    />
    <BasicSelect
      v-model="abreise"
      label="Abreise"
      :options="optionen(zeitraum.anreise, tage.at(-1)!)"
    />
  </div>
  <NaechteWahl
    v-model="schlaeft"
    label="Übernachtungen"
    :naechte="naechte"
  />
</template>
