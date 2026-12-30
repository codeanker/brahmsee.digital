<script setup lang="ts">
import { CheckIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import type { AnmeldungDetail } from '@/composables/useAnmeldung'
import type { MahlzeitType } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

type Veranstaltung = AnmeldungDetail['unterveranstaltung']['veranstaltung']

const props = defineProps<{
  veranstaltung: Pick<Veranstaltung, 'beginn' | 'ende' | 'aufbauBeginn' | 'mahlzeiten'>
  /** Zeigt Kästchen zum Ankreuzen statt Haken */
  editable?: boolean
}>()

const mahlzeitenIds = defineModel<string[]>('mahlzeitenIds', { required: true })
const uebernachtungsTage = defineModel<Date[]>('uebernachtungsTage', { required: true })

const typen: { type: MahlzeitType; name: string }[] = [
  { type: 'FRUEHSTUECK', name: 'Frühstück' },
  { type: 'MITTAGESSEN', name: 'Mittagessen' },
  { type: 'ABENDESSEN', name: 'Abendessen' },
]

const dayKey = (date: Date) => date.toISOString().slice(0, 10)

const tage = computed(() => {
  // Bei der Crew beginnt die Tabelle mit dem Aufbau
  const beginn = props.veranstaltung.aufbauBeginn ?? props.veranstaltung.beginn
  const count = dayjs(props.veranstaltung.ende).diff(beginn, 'day') + 1
  return Array.from({ length: count }, (_, index) => {
    // Die Tage stehen ohne Uhrzeit in der Datenbank, deshalb wird in UTC gezählt
    const date = new Date(beginn)
    date.setUTCDate(date.getUTCDate() + index)
    return { date, key: dayKey(date), letzter: index === count - 1 }
  })
})

type Zelle = { key: string; label: string; aktiv: boolean; toggle: () => void } | null

const zeilen = computed(() => [
  ...typen.map(({ type, name }) => ({
    name,
    zellen: tage.value.map<Zelle>(({ date, key }) => {
      const mahlzeit = props.veranstaltung.mahlzeiten.find((m) => m.type === type && dayKey(m.date) === key)
      if (!mahlzeit) return null
      const aktiv = mahlzeitenIds.value.includes(mahlzeit.id)
      return {
        key: mahlzeit.id,
        label: `${name} am ${dayjs(date).format('dddd')}`,
        aktiv,
        toggle: () =>
          (mahlzeitenIds.value = aktiv
            ? mahlzeitenIds.value.filter((id) => id !== mahlzeit.id)
            : [...mahlzeitenIds.value, mahlzeit.id]),
      }
    }),
  })),
  {
    name: 'Übernachtung',
    zellen: tage.value.map<Zelle>(({ date, key, letzter }) => {
      if (letzter) return null
      const aktiv = uebernachtungsTage.value.some((tag) => dayKey(tag) === key)
      return {
        key,
        label: `Übernachtung am ${dayjs(date).format('dddd')}`,
        aktiv,
        toggle: () =>
          (uebernachtungsTage.value = aktiv
            ? uebernachtungsTage.value.filter((tag) => dayKey(tag) !== key)
            : [...uebernachtungsTage.value, date]),
      }
    }),
  },
])
</script>

<template>
  <div class="overflow-x-auto">
    <table class="w-full">
      <thead>
        <tr class="border-b border-gray-300 dark:border-gray-700 text-sm">
          <th class="px-2 py-2 text-left font-medium">Mahlzeit</th>
          <th
            v-for="tag in tage"
            :key="tag.key"
            class="px-2 py-2 text-center font-medium whitespace-nowrap"
          >
            {{ dayjs(tag.date).format('dd, DD.MM.') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="zeile in zeilen"
          :key="zeile.name"
          class="border-b border-gray-200 dark:border-gray-700 last:border-0"
        >
          <th class="px-2 py-2.5 text-left font-medium">{{ zeile.name }}</th>
          <td
            v-for="(zelle, index) in zeile.zellen"
            :key="zelle?.key ?? index"
            class="px-2 py-2.5 text-center"
          >
            <input
              v-if="zelle && editable"
              type="checkbox"
              :checked="zelle.aktiv"
              :aria-label="zelle.label"
              @change="zelle.toggle"
            />
            <template v-else-if="zelle?.aktiv">
              <CheckIcon class="mx-auto size-5 text-primary-700 dark:text-primary-400" />
              <span class="sr-only">Ja</span>
            </template>
            <span
              v-else
              class="text-gray-400"
              ><span aria-hidden="true">–</span><span class="sr-only">Nein</span></span
            >
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
