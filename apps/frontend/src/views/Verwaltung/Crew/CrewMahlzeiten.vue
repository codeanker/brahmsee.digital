<script setup lang="ts">
import { CheckIcon, InformationCircleIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import { useSpeichern } from '@/composables/useSpeichern'
import { vonHandGeaendert } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import { artNamen, tage } from '../Verpflegung/rechnen'
import { name, type Crew } from './rechnen'
import { crewLaedt, useCrew } from './useCrew'

type Mahlzeit = Crew['mahlzeiten'][number]

const { plan } = defineProps<{ plan: Crew }>()
const { bearbeitbar } = useCrew()
const alleTage = computed(() => tage(plan.mahlzeiten))
const kurz = { FRUEHSTUECK: 'Früh', MITTAGESSEN: 'Mittag', ABENDESSEN: 'Abend' }

/** Häkchen, die der Server noch nicht bestätigt hat */
const geklickt = ref<Record<string, boolean>>({})
const schluessel = (personId: string, mahlzeitId: string) => `${personId} ${mahlzeitId}`

const zeilen = computed(() =>
  plan.personen.map((person) => {
    const isst = new Set(
      plan.mahlzeiten
        .filter(({ id }) => geklickt.value[schluessel(person.id, id)] ?? person.mahlzeitIds.includes(id))
        .map(({ id }) => id)
    )
    return { id: person.id, name: name(person), isst, vonHand: new Set(vonHandGeaendert(plan.mahlzeiten, person, [...isst])) }
  })
)

const { mutate: speichern } = useSpeichern(
  (input: { anmeldungId: string; mahlzeitId: string; isst: boolean }) => apiClient.crew.mahlzeit.mutate(input),
  { laedt: crewLaedt, fehler: 'Die Mahlzeit konnte nicht gespeichert werden.' }
)
function wechsle(anmeldungId: string, mahlzeitId: string, isst: boolean) {
  const key = schluessel(anmeldungId, mahlzeitId)
  geklickt.value[key] = isst
  speichern({ anmeldungId, mahlzeitId, isst }, { onSettled: () => delete geklickt.value[key] })
}

const linie = (mahlzeit: Mahlzeit, i: number) =>
  i === 0 ? 'border-l border-l-slate-300 dark:border-l-gray-600' : 'border-l border-l-slate-200 dark:border-l-gray-700'
</script>

<template>
  <div
    class="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-gray-200 bg-slate-50 px-4 py-3.5 dark:border-gray-700 dark:bg-slate-800"
  >
    <InformationCircleIcon
      class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
      aria-hidden="true"
    />
    <p class="mb-0 min-w-0 flex-1 basis-52">
      Vorbelegt aus der Übernachtung: Abendessen am Anreisetag bis Frühstück am Abreisetag.
      <template v-if="bearbeitbar">Einzelne Häkchen kannst du ändern.</template>
    </p>
    <span class="flex items-center gap-2 whitespace-nowrap max-sm:ml-9">
      <span
        class="size-4 rounded bg-yellow-200 dark:bg-yellow-700"
        aria-hidden="true"
      />
      von Hand geändert
    </span>
  </div>

  <p v-if="plan.mahlzeiten.length === 0">Bei dieser Veranstaltung gibt es keine Mahlzeiten.</p>
  <div
    v-else
    class="overflow-x-auto"
    tabindex="0"
    role="region"
    aria-label="Mahlzeiten der Crew"
  >
    <table class="mahlzeiten w-full min-w-[900px] table-fixed tabular-nums">
      <thead>
        <tr>
          <th
            rowspan="2"
            scope="col"
            class="w-[180px] border-b-2 border-slate-300 px-2.5 py-2 text-left align-bottom font-semibold dark:border-gray-700"
          >
            Person
          </th>
          <th
            v-for="tag in alleTage"
            :key="tag.wert"
            scope="colgroup"
            :colspan="tag.mahlzeiten.length"
            class="border-l border-l-slate-300 px-1.5 pt-2 text-center font-semibold dark:border-l-gray-600"
          >
            {{ dayjs(tag.datum).format('dd DD.MM.') }}
          </th>
        </tr>
        <tr>
          <template
            v-for="tag in alleTage"
            :key="tag.wert"
          >
            <th
              v-for="(mahlzeit, i) in tag.mahlzeiten"
              :key="mahlzeit.id"
              scope="col"
              class="border-b-2 border-b-slate-300 px-1.5 pb-2 pt-1.5 text-center text-[13px] font-normal text-slate-600 dark:border-b-gray-700 dark:text-gray-400"
              :class="linie(mahlzeit, i)"
            >
              {{ kurz[mahlzeit.type] }}
            </th>
          </template>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="zeile in zeilen"
          :key="zeile.id"
        >
          <th
            scope="row"
            class="whitespace-nowrap px-2.5 py-0 text-left font-medium"
          >
            {{ zeile.name }}
          </th>
          <template
            v-for="tag in alleTage"
            :key="tag.wert"
          >
            <td
              v-for="(mahlzeit, i) in tag.mahlzeiten"
              :key="mahlzeit.id"
              class="h-[33px] px-1 py-0 text-center"
              :class="linie(mahlzeit, i)"
            >
              <label
                class="inline-flex h-[27px] w-9 items-center justify-center rounded-md align-middle"
                :class="[
                  zeile.vonHand.has(mahlzeit.id) && 'bg-yellow-200 dark:bg-yellow-700',
                  bearbeitbar && 'cursor-pointer',
                ]"
              >
                <input
                  v-if="bearbeitbar"
                  type="checkbox"
                  class="!size-[18px]"
                  :checked="zeile.isst.has(mahlzeit.id)"
                  :aria-label="`${zeile.name}, ${artNamen[mahlzeit.type]} am ${dayjs(tag.datum).format('dddd, D. MMMM')}${zeile.vonHand.has(mahlzeit.id) ? ', von Hand geändert' : ''}`"
                  @change="wechsle(zeile.id, mahlzeit.id, ($event.target as HTMLInputElement).checked)"
                />
                <CheckIcon
                  v-else-if="zeile.isst.has(mahlzeit.id)"
                  class="size-4 stroke-2"
                  aria-label="isst mit"
                />
              </label>
            </td>
          </template>
        </tr>
      </tbody>
      <tfoot>
        <tr class="font-semibold">
          <th
            scope="row"
            class="border-t border-slate-300 px-2.5 py-2.5 text-left dark:border-gray-600"
          >
            Personen
          </th>
          <template
            v-for="tag in alleTage"
            :key="tag.wert"
          >
            <td
              v-for="(mahlzeit, i) in tag.mahlzeiten"
              :key="mahlzeit.id"
              class="border-t border-t-slate-300 px-1 py-2.5 text-center dark:border-t-gray-600"
              :class="linie(mahlzeit, i)"
            >
              {{ zeilen.filter(({ isst }) => isst.has(mahlzeit.id)).length }}
            </td>
          </template>
        </tr>
      </tfoot>
    </table>
  </div>
</template>

<style scoped>
.mahlzeiten tbody tr:nth-child(odd) > * {
  @apply bg-slate-50 dark:bg-slate-800;
}
.mahlzeiten tfoot > tr > * {
  @apply bg-slate-100 dark:bg-slate-800;
}
@media (max-width: 767px) {
  .mahlzeiten tr:first-child > th:first-child,
  .mahlzeiten tbody th {
    @apply sticky left-0 z-[1];
  }
  .mahlzeiten thead tr:first-child > th:first-child,
  .mahlzeiten tbody tr:nth-child(even) > th {
    @apply bg-white dark:bg-gray-950;
  }
}
</style>
