<script setup lang="ts">
import { computed, ref } from 'vue'

import BelegungsBalken from '@/components/UIComponents/BelegungsBalken.vue'
import Button from '@/components/UIComponents/Button.vue'
import { mehrzahl } from '@/helpers/mehrzahl'
import { belegt, gruppenIn, stand, summen, type Plan, type Raum, type Stand } from './rechnen'

const { plan, auswahl, bearbeitbar } = defineProps<{
  plan: Plan
  /** Anzahl der Personen, die gerade ausgewählt sind */
  auswahl: number
  bearbeitbar: boolean
}>()
const emit = defineEmits<{
  unterbringen: [unterkunftId: string]
  verlegen: [gruppeId: string, unterkunftId: string]
}>()

const zeilen = computed(() =>
  plan.unterkuenfte.map((unterkunft) => {
    const summe = summen(unterkunft)
    return { ...unterkunft, summe, gruppen: gruppenIn(plan, unterkunft), danach: summe.frei - auswahl }
  })
)
// Hervorgehoben ist die Unterkunft, in der danach am wenigsten Plätze übrig bleiben
const passend = computed(
  () => zeilen.value.filter(({ danach, summe }) => danach >= 0 && summe.zuViel === 0).sort((a, b) => a.danach - b.danach)[0]?.id
)

const farben: Record<Stand, string> = {
  voll: 'border-primary-200 bg-primary-200 font-semibold text-primary-900 dark:border-primary-800 dark:bg-primary-800 dark:text-white',
  teilweise: 'border-primary-300 bg-primary-50 font-semibold text-primary-900 dark:border-primary-700 dark:bg-primary-950 dark:text-primary-200',
  frei: 'border-slate-300 text-slate-600 dark:border-gray-600 dark:text-gray-400',
  zuViele: 'border-red-700 bg-red-50 font-semibold text-red-700 dark:border-red-500 dark:bg-red-950 dark:text-red-300',
  reserviert: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-gray-700 dark:bg-slate-700 dark:text-gray-300',
}
const beschreibung = (raum: Raum) =>
  `${raum.name}: ${belegt(raum)} von ${raum.plaetze} belegt${raum.reserviertFuer ? `, reserviert für ${raum.reserviertFuer}` : ''}`

const ueber = ref<string>()
function ablegen(unterkunftId: string) {
  ueber.value = undefined
  emit('unterbringen', unterkunftId)
}
</script>

<template>
  <p v-if="zeilen.length === 0">
    Es gibt noch keine Unterkünfte. Lege sie unter
    <RouterLink
      :to="{ name: 'Unterbringung Unterkünfte' }"
      class="link"
      >Häuser und Zelte</RouterLink
    >
    an.
  </p>
  <table
    v-else
    class="w-full max-lg:block"
  >
    <thead class="max-lg:sr-only">
      <tr class="border-b-2 border-slate-300 text-left dark:border-gray-700 [&>th]:px-2.5 [&>th]:py-3.5 [&>th]:font-semibold">
        <th
          scope="col"
          class="w-[14%]"
        >
          Unterkunft
        </th>
        <th
          scope="col"
          class="w-[11%]"
        >
          Belegt
        </th>
        <th
          scope="col"
          class="w-[31%]"
        >
          Gliederungen
        </th>
        <th
          scope="col"
          class="w-[28%]"
        >
          Zimmer, Hütten und Zelte
        </th>
        <th scope="col">
          <template v-if="auswahl > 0">Auswahl: {{ mehrzahl(auswahl, 'Person', 'Personen') }}</template>
          <span
            v-else
            class="sr-only"
            >Auswahl unterbringen</span
          >
        </th>
      </tr>
    </thead>
    <tbody class="max-lg:block">
      <tr
        v-for="{ id, name, zusatz, summe, gruppen, raeume, danach } in zeilen"
        :key="id"
        class="even:bg-slate-50 dark:even:bg-slate-800 max-lg:grid max-lg:gap-2.5 max-lg:border-b max-lg:border-gray-200 max-lg:px-3 max-lg:py-4 dark:max-lg:border-gray-700 lg:[&>td]:px-2.5 lg:[&>td]:py-2.5 lg:[&>th]:px-2.5"
        :class="{ 'outline outline-2 -outline-offset-2 outline-primary-700': ueber === id }"
        @dragover="auswahl > 0 && bearbeitbar && ($event.preventDefault(), (ueber = id))"
        @dragleave="ueber = undefined"
        @drop.prevent="ablegen(id)"
      >
        <th
          scope="row"
          class="text-left font-normal"
        >
          <b class="block font-semibold">{{ name }}</b>
          <span class="text-sm text-slate-600 dark:text-gray-400">{{ zusatz }}</span>
        </th>
        <td>
          <span class="mb-1.5 block"
            ><b
              class="font-semibold"
              :class="{ 'text-red-700 dark:text-red-400': summe.zuViel > 0 }"
              >{{ summe.belegt }}</b
            >
            von {{ summe.plaetze }}</span
          >
          <BelegungsBalken
            :belegt="summe.belegt"
            :plaetze="summe.plaetze"
            :zu-viel="summe.zuViel > 0"
            ohne-text
          />
        </td>
        <td>
          <div class="flex flex-wrap gap-1.5">
            <component
              :is="bearbeitbar ? 'button' : 'span'"
              v-for="gruppe in gruppen"
              :key="gruppe.id"
              :type="bearbeitbar ? 'button' : undefined"
              :title="bearbeitbar ? `${gruppe.name} neu verteilen` : undefined"
              class="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-left font-medium dark:border-gray-600 dark:bg-dark-primary"
              :class="{ 'hover:border-primary-700': bearbeitbar }"
              @click="bearbeitbar && emit('verlegen', gruppe.id, id)"
            >
              {{ gruppe.name }}{{ gruppe.teil ? ' (Teil)' : '' }}
              <b class="font-semibold tabular-nums">{{ gruppe.anzahl }}</b>
            </component>
            <span
              v-if="gruppen.length === 0"
              class="text-slate-600 dark:text-gray-400"
              >noch niemand</span
            >
          </div>
        </td>
        <td>
          <ul class="flex flex-wrap gap-1">
            <li
              v-for="raum in raeume"
              :key="raum.id"
              class="flex h-[26px] min-w-[39px] items-center justify-center rounded-md border px-1 text-[12px] tabular-nums"
              :class="farben[stand(raum)]"
              :title="beschreibung(raum)"
            >
              <span class="sr-only">{{ beschreibung(raum) }}</span>
              <span aria-hidden="true">{{ stand(raum) === 'reserviert' ? 'R' : `${belegt(raum)}/${raum.plaetze}` }}</span>
            </li>
          </ul>
        </td>
        <td class="text-slate-600 dark:text-gray-400">
          <template v-if="auswahl > 0 && bearbeitbar">
            <template v-if="summe.zuViel > 0">zu voll</template>
            <template v-else-if="danach < 0">{{ mehrzahl(-danach, 'Platz', 'Plätze') }} zu wenig</template>
            <span
              v-else
              class="inline-flex flex-col items-center gap-1 text-sm max-lg:flex max-lg:items-stretch max-lg:text-center"
            >
              <Button
                :color="id === passend ? 'primary' : 'secondary'"
                :aria-label="`In ${name} unterbringen`"
                @click="emit('unterbringen', id)"
                >Hier unterbringen</Button
              >
              danach {{ danach }} frei
            </span>
          </template>
        </td>
      </tr>
    </tbody>
  </table>
</template>
