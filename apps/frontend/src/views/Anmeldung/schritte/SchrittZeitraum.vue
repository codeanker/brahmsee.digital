<script setup lang="ts">
import { computed, ref } from 'vue'

import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import NaechteWahl from '@/components/BasicInputs/NaechteWahl.vue'
import type { OeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import { useZeitraum, type Zeitraum } from '@/composables/useZeitraum'
import { mahlzeitenNachWechsel, naechteVon } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import type { Entwurf } from './entwurf'

/** Von wann bis wann jemand aus der Crew da ist. Daraus ergeben sich Bett und Mahlzeiten. */
const { ausschreibung } = defineProps<{ ausschreibung: OeffentlicheAusschreibung }>()
const entwurf = defineModel<Entwurf>({ required: true })

const { beginn, ende, aufbauBeginn } = ausschreibung.veranstaltung
const naechte = naechteVon(aufbauBeginn ?? beginn, ende)
const zeitraum = computed({
  get: () => entwurf.value.zeitraum!,
  set: (nachher: Zeitraum) => {
    const { zeitraum: vorher, mahlzeitenIds: gewaehlt } = entwurf.value
    entwurf.value.mahlzeitenIds = mahlzeitenNachWechsel(ausschreibung.mahlzeiten, { vorher: vorher!, nachher, gewaehlt })
    entwurf.value.zeitraum = nachher
  },
})
const { tage, anreise, abreise, schlaeft } = useZeitraum(zeitraum, () => naechte)

const optionen = (von: Date, bis: Date) =>
  tage.value
    .filter((tag) => von <= tag && tag <= bis)
    .map((tag) => ({ value: tag.getTime(), label: dayjs(tag).format('dddd, D. MMMM') }))
const uhrzeiten = [
  { value: '', label: 'Weiß ich noch nicht' },
  ...Array.from({ length: 17 }, (_, i) => i + 7).map((stunde) => ({
    value: `${String(stunde).padStart(2, '0')}:00`,
    label: `${stunde} Uhr`,
  })),
]

/** Wer das Häkchen wieder entfernt, bekommt die Nächte von vorher zurück */
const vorher = ref<Date[]>()
const nurTagsueber = computed({
  get: () => schlaeft.value.length === 0,
  set: (tagsueber) => {
    if (tagsueber) vorher.value = schlaeft.value
    const { anreise: von, abreise: bis } = zeitraum.value
    schlaeft.value = tagsueber ? [] : (vorher.value ?? naechteVon(von, bis))
  },
})
</script>

<template>
  <div class="grid gap-x-3.5 gap-y-5 sm:grid-cols-2">
    <BasicSelect
      v-model="anreise"
      label="Anreise"
      required
      :options="optionen(tage[0]!, zeitraum.abreise)"
    />
    <BasicSelect
      v-model="entwurf.ankunft"
      label="Ungefähre Ankunft"
      :options="uhrzeiten"
    />
    <BasicSelect
      v-model="abreise"
      class="sm:col-span-2"
      label="Abreise"
      required
      :options="optionen(zeitraum.anreise, tage.at(-1)!)"
    />
  </div>
  <NaechteWahl
    v-model="schlaeft"
    label="Ich übernachte"
    :naechte="naechte"
    gross
  />
  <label class="flex items-center gap-2.5">
    <input
      v-model="nurTagsueber"
      type="checkbox"
    />
    Ich helfe nur tagsüber und brauche kein Bett.
  </label>
  <BasicTextArea
    v-model="entwurf.unterkunftWunsch"
    label="Wunsch zur Unterkunft"
    placeholder="Zum Beispiel: gern mit Meike in ein Zimmer"
    :rows="2"
  />
</template>
