<script setup lang="ts">
import { CheckIcon, PrinterIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicCheckbox from '@/components/BasicInputs/BasicCheckbox.vue'
import ZahlFeld from '@/components/BasicInputs/ZahlFeld.vue'
import Button from '@/components/UIComponents/Button.vue'
import Dialog from '@/components/UIComponents/Dialog.vue'
import DruckSeite from '@/components/UIComponents/DruckSeite.vue'
import { useDrucken } from '@/composables/useDrucken'
import { useSpeichern } from '@/composables/useSpeichern'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { angefragtText, flaecheText, gewichtText, zelteSumme, type Zelt } from './zelte'

const { zelte, veranstaltung } = defineProps<{
  zelte: Zelt[]
  veranstaltung: { id: string; name: string; beginn: Date; ende: Date }
}>()
const emit = defineEmits<{ close: [] }>()

const zeilen = ref(zelte.map((zelt) => ({ ...zelt, anzahl: zelt.eingeplant })))
const summe = computed(() => zelteSumme(zeilen.value))
const verfuegbar = computed(() => zeilen.value.reduce((n, zelt) => n + zelt.verfuegbar, 0))
/** Der Server schreibt nur Gliederungen, die mehr Zelte geben sollen als bisher */
const benachrichtigen = ref(true)
const transport = computed(() => zeilen.value.filter(({ anzahl }) => anzahl > 0))

const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.unterbringung.zelteEinplanen.mutate({
      veranstaltungId: veranstaltung.id,
      zelte: zeilen.value.map(({ id, anzahl }) => ({ id, anzahl })),
      benachrichtigen: benachrichtigen.value,
    }),
  {
    laedt: [['unterbringung'], ['zelt']],
    erfolg: ({ angefragt }) => angefragtText(angefragt),
    fehler: 'Die Zelte konnten nicht eingeplant werden.',
    danach: () => emit('close'),
  }
)
const { druckt, drucken } = useDrucken<'transport'>()
</script>

<template>
  <Dialog
    title="Zelte aus dem Bestand"
    :description="`Verfügbar vom ${formatZeitraum(veranstaltung.beginn, veranstaltung.ende)}. Defekte und verplante Zelte sind schon abgezogen.`"
    @close="emit('close')"
  >
    <p v-if="zeilen.length === 0">Im Bestand gibt es keine einsatzbereiten Zelte.</p>
    <div
      v-else
      class="overflow-x-auto"
    >
      <table class="w-full tabular-nums [&_td]:px-2.5 [&_td]:py-1.5 max-sm:[&_td]:px-1 [&_th]:px-2.5 [&_th]:py-3 max-sm:[&_th]:px-1">
        <thead>
          <tr class="border-b-2 border-slate-300 text-right dark:border-gray-700 [&>th]:font-semibold">
            <th
              scope="col"
              class="text-left"
            >
              Gehört
            </th>
            <th
              scope="col"
              class="text-left max-sm:hidden"
            >
              Zelttyp
            </th>
            <th scope="col">Verfügbar</th>
            <th scope="col">Einplanen</th>
            <th
              scope="col"
              class="max-sm:hidden"
            >
              Plätze
            </th>
            <th
              scope="col"
              class="max-sm:hidden"
            >
              Gewicht
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="zelt in zeilen"
            :key="zelt.id"
            class="text-right even:bg-slate-50 dark:even:bg-slate-800"
          >
            <td class="break-words text-left font-semibold">
              {{ zelt.gehoert }}
              <span class="block font-normal text-slate-600 sm:hidden dark:text-gray-400">{{ zelt.typ }}</span>
            </td>
            <td class="whitespace-nowrap text-left max-sm:hidden">{{ zelt.typ }}</td>
            <td>{{ zelt.verfuegbar }}</td>
            <td>
              <ZahlFeld
                v-model="zelt.anzahl"
                class="ml-auto"
              breite="!w-[58px]"
                :label="`${zelt.typ} von ${zelt.gehoert} einplanen`"
                :max="Math.max(zelt.verfuegbar, zelt.eingeplant)"
                sofort
                null-zeigen
              />
            </td>
            <td
              class="max-sm:hidden"
              :class="{ 'text-slate-600 dark:text-gray-400': zelt.anzahl === 0 }"
            >
              {{ zelt.anzahl * zelt.plaetze }}
            </td>
            <td
              class="whitespace-nowrap max-sm:hidden"
              :class="{ 'text-slate-600 dark:text-gray-400': zelt.anzahl === 0 }"
            >
              {{ gewichtText(zelt.anzahl * zelt.gewicht) }}
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="border-t border-slate-300 bg-slate-100 text-right dark:border-gray-700 dark:bg-slate-700 [&>*]:font-semibold">
            <th
              scope="row"
              class="text-left"
            >
              Zusammen
            </th>
            <td class="max-sm:hidden" />
            <td>{{ verfuegbar }}</td>
            <td>{{ summe.anzahl }}</td>
            <td class="max-sm:hidden">{{ summe.plaetze }}</td>
            <td class="whitespace-nowrap max-sm:hidden">{{ gewichtText(summe.gewicht) }}</td>
          </tr>
        </tfoot>
      </table>
    </div>
    <p class="mb-4 mt-4 flex flex-wrap gap-x-7 text-slate-600 dark:text-gray-400">
      <span
        ><b class="font-semibold text-primary-950 dark:text-gray-200">{{ flaecheText(summe.flaeche) }}</b> Zeltfläche</span
      >
      <span
        ><b class="font-semibold text-primary-950 dark:text-gray-200">{{ gewichtText(summe.gewicht) }}</b> für den Transport</span
      >
    </p>
    <BasicCheckbox
      v-model="benachrichtigen"
      label="Gliederungen per E-Mail um ihre Zelte bitten"
    />
    <template #aktionen>
      <Button
        color="secondary"
        class="mr-auto flex items-center max-md:!hidden"
        :disabled="transport.length === 0"
        @click="drucken('transport')"
      >
        <PrinterIcon class="size-5" />
        <span>Transportliste</span>
      </Button>
      <Button
        color="outline"
        @click="emit('close')"
        >Abbrechen</Button
      >
      <Button
        class="flex items-center"
        :disabled="isPending"
        @click="speichern()"
      >
        <CheckIcon class="size-5" />
        <span>Übernehmen</span>
      </Button>
    </template>
    <DruckSeite
      v-if="druckt"
      titel="Transportliste Zelte"
      :untertitel="`${veranstaltung.name}, ${formatZeitraum(veranstaltung.beginn, veranstaltung.ende)}`"
    >
      <table class="w-full [&_td]:py-2 [&_td]:pr-3 [&_th]:py-1.5 [&_th]:pr-3">
        <thead>
          <tr class="border-b border-black text-left">
            <th class="w-8"><span class="sr-only">Verladen</span></th>
            <th>Gehört</th>
            <th>Zelte</th>
            <th>Lagerort</th>
            <th>Ansprechperson</th>
            <th class="text-right">Gewicht</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="zelt in transport"
            :key="zelt.id"
            class="break-inside-avoid border-b border-slate-300"
          >
            <td><span class="block size-4 border border-black" /></td>
            <td class="font-semibold">{{ zelt.gehoert }}</td>
            <td class="whitespace-nowrap">{{ zelt.anzahl }} × {{ zelt.typ }}</td>
            <td>{{ zelt.lagerort }}</td>
            <td>{{ zelt.ansprechperson }}</td>
            <td class="whitespace-nowrap text-right">{{ gewichtText(zelt.anzahl * zelt.gewicht) }}</td>
          </tr>
          <tr class="font-semibold">
            <td />
            <td>Zusammen</td>
            <td>{{ summe.anzahl }}</td>
            <td colspan="2" />
            <td class="text-right">{{ gewichtText(summe.gewicht) }}</td>
          </tr>
        </tbody>
      </table>
    </DruckSeite>
  </Dialog>
</template>
