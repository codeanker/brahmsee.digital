<script setup lang="ts">
import { computed } from 'vue'

import { artNamen, arten, tage } from '@/views/Verwaltung/Verpflegung/rechnen'
import type { MahlzeitType } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

/** Mahlzeiten je Tag ankreuzen. Tage, an denen die Person nicht da ist, stehen nur mit einem Häkchen darin. */
const { mahlzeiten, von, bis } = defineProps<{
  mahlzeiten: { id: string; type: MahlzeitType; date: Date }[]
  von: Date
  bis: Date
}>()
const gewaehlt = defineModel<string[]>({ required: true })

const esstage = computed(() =>
  tage(mahlzeiten).filter(
    ({ datum, mahlzeiten: amTag }) =>
      (von <= datum && datum <= bis) || amTag.some(({ id }) => gewaehlt.value.includes(id))
  )
)
const essarten = computed(() => arten.filter((art) => mahlzeiten.some(({ type }) => type === art)))
const wechsle = (id: string) =>
  (gewaehlt.value = gewaehlt.value.includes(id) ? gewaehlt.value.filter((m) => m !== id) : [...gewaehlt.value, id])
</script>

<template>
  <section
    v-if="esstage.length > 0"
    aria-label="Mahlzeiten"
  >
    <h3 class="mb-0 text-[length:var(--schrift-feld,15px)] font-semibold">Mahlzeiten</h3>
    <p class="mb-1 text-slate-600 dark:text-gray-400">Aus dem Zeitraum vorbelegt, einzeln änderbar.</p>
    <table class="w-full">
      <thead>
        <tr class="text-[13px] text-slate-600 dark:text-gray-400">
          <th><span class="sr-only">Tag</span></th>
          <th
            v-for="art in essarten"
            :key="art"
            scope="col"
            class="pb-1 text-center font-medium"
          >
            {{ artNamen[art].replace('essen', '') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="tag in esstage"
          :key="tag.wert"
          class="border-t border-gray-200 dark:border-gray-700"
        >
          <th
            scope="row"
            class="py-2 text-left font-medium"
          >
            {{ dayjs(tag.datum).format('dd DD.MM.') }}
          </th>
          <td
            v-for="art in essarten"
            :key="art"
            class="py-2 text-center"
          >
            <input
              v-for="mahlzeit in tag.mahlzeiten.filter(({ type }) => type === art)"
              :key="mahlzeit.id"
              type="checkbox"
              :aria-label="`${artNamen[art]} am ${dayjs(tag.datum).format('dddd')}`"
              :checked="gewaehlt.includes(mahlzeit.id)"
              @change="wechsle(mahlzeit.id)"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
