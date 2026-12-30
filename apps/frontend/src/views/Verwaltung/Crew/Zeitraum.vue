<script setup lang="ts">
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import NaechteWahl from '@/components/BasicInputs/NaechteWahl.vue'
import { useZeitraum, type Zeitraum } from '@/composables/useZeitraum'
import { dayjs } from '@codeanker/helpers'

/** Anreise, Abreise und die Übernachtungen dazwischen */
const { naechte } = defineProps<{ naechte: Date[] }>()
const zeitraum = defineModel<Zeitraum>({ required: true })

const { tage, anreise, abreise, schlaeft } = useZeitraum(zeitraum, () => naechte)
const optionen = (von: Date, bis: Date) =>
  tage.value
    .filter((tag) => von <= tag && tag <= bis)
    .map((tag) => ({ value: tag.getTime(), label: dayjs(tag).format('dddd, DD.MM.') }))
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
