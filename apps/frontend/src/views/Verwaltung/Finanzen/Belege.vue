<script setup lang="ts">
import { formatDate } from '@codeanker/helpers'
import { PlusIcon } from '@heroicons/vue/24/outline'
import { createColumnHelper } from '@tanstack/vue-table'
import { computed, h, ref, useTemplateRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import DataTable from '@/components/Table/DataTable.vue'
import { lokaleQuery } from '@/components/Table/lokaleQuery'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Umschalter from '@/components/UIComponents/Umschalter.vue'
import { useFilterInAdresse } from '@/composables/useFilterInAdresse'
import { exportLink } from '@/helpers/exportLink'
import { mehrzahl } from '@/helpers/mehrzahl'
import Belegeingang from './Belegeingang.vue'
import BuchungNeuDialog from './BuchungNeuDialog.vue'
import BuchungSheet from './BuchungSheet.vue'
import FinanzenRahmen from './FinanzenRahmen.vue'
import { genau, postenOptionen, useFinanzen, useFinanzrechte, zahlwegNamen, zahlwegOptionen, type Buchung } from './useFinanzen'

const route = useRoute()
const router = useRouter()
const { veranstaltungId, bearbeitbar } = useFinanzrechte()
const { data: buchungen, isFetching, refetch } = useFinanzen('buchungen')
const { data: eingang } = useFinanzen('eingang')
const { data: finanzen } = useFinanzen('get', { nebenbei: true })

const ansicht = computed({
  get: () => (route.query.ansicht === 'eingang' ? 'eingang' : 'buchungen'),
  set: (neu) => router.replace({ query: neu === 'eingang' ? { ansicht: neu } : {} }),
})
const filter = useFilterInAdresse({ betreff: 'text', posten: 'liste', zahlweg: 'liste', beleg: 'text', stand: 'liste', richtung: 'text' })

const ohneBeleg = computed(() => (buchungen.value ?? []).filter(({ belegFehlt }) => belegFehlt).length)
const staende = {
  ZU_PRUEFEN: { text: 'Zu prüfen', color: 'warning' },
  GEBUCHT: { text: 'Gebucht', color: 'secondary' },
  ABGELEHNT: { text: 'Abgelehnt', color: 'danger' },
} as const
const stand = (buchung: Buchung) =>
  buchung.aufgehoben ? h(Badge, { color: 'muted', text: 'Aufgehoben' }) : h(Badge, staende[buchung.stand])
const seite = (richtung: Buchung['richtung']) => (buchung: Buchung) => (buchung.richtung === richtung ? buchung.betrag : 0)
const betrag = (cent: number) => h('span', { class: cent === 0 ? 'text-slate-500 dark:text-gray-400' : 'whitespace-nowrap' }, genau(cent))
const rechts = { header: 'text-right', body: 'text-right tabular-nums' }

const column = createColumnHelper<Buchung>()
const columns = [
  column.accessor('datum', {
    header: 'Datum',
    enableSorting: true,
    cell: ({ getValue }) => formatDate(getValue()),
    meta: { mobil: false, class: { body: 'tabular-nums' } },
  }),
  column.accessor('betreff', {
    header: 'Betreff',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ getValue }) => h('span', { class: 'font-medium text-primary-700 underline dark:text-primary-400' }, getValue()),
    meta: { mobil: 'titel', class: { body: 'min-w-40' }, filter: { type: 'text', label: 'Betreff oder Name' } },
  }),
  column.accessor('gegenueber', { header: 'Von oder an', enableSorting: true, meta: { mobil: false } }),
  column.accessor(({ posten }) => posten?.name ?? '', {
    id: 'posten',
    header: 'Posten',
    enableSorting: true,
    enableColumnFilter: true,
    meta: {
      mobil: false,
      filter: { type: 'multi-select', order: 1, options: async () => postenOptionen(finanzen.value?.bereiche) },
    },
  }),
  column.accessor(({ zahlweg }) => zahlwegNamen[zahlweg], {
    id: 'zahlweg',
    header: 'Bezahlt über',
    enableSorting: true,
    enableColumnFilter: true,
    meta: { mobil: false, filter: { type: 'multi-select', order: 2, options: zahlwegOptionen } },
  }),
  column.accessor(({ belege, belegFehlt }) => (belege.length > 0 ? 'vorhanden' : belegFehlt ? 'fehlt' : 'nicht nötig'), {
    id: 'beleg',
    header: 'Beleg',
    enableColumnFilter: true,
    meta: {
      optional: true,
      mobil: false,
      filter: {
        type: 'select',
        label: 'Beleg vorhanden',
        order: 3,
        options: [
          { value: 'ja', label: 'Beleg vorhanden' },
          { value: 'fehlt', label: 'Beleg fehlt' },
        ],
      },
    },
  }),
  column.accessor(seite('AUSGABE'), {
    id: 'richtung',
    header: 'Ausgabe',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ getValue }) => betrag(getValue()),
    meta: {
      mobil: false,
      class: rechts,
      filter: {
        type: 'select',
        label: 'Ausgabe oder Einnahme',
        order: 5,
        optional: true,
        options: [
          { value: 'AUSGABE', label: 'Ausgaben' },
          { value: 'EINNAHME', label: 'Einnahmen' },
        ],
      },
    },
  }),
  column.accessor(seite('EINNAHME'), {
    id: 'einnahme',
    header: 'Einnahme',
    enableSorting: true,
    cell: ({ getValue }) => betrag(getValue()),
    meta: { mobil: false, class: rechts },
  }),
  column.display({
    id: 'mobil',
    header: 'Angaben',
    cell: ({ row: { original } }) =>
      [
        `${original.richtung === 'AUSGABE' ? 'Ausgabe' : 'Einnahme'} ${genau(original.betrag)}`,
        formatDate(original.datum),
        original.gegenueber,
        original.posten?.name,
      ]
        .filter(Boolean)
        .join(', '),
    meta: { hidden: true, mobil: 'text' },
  }),
  column.accessor('stand', {
    header: 'Stand',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ row: { original } }) => stand(original),
    meta: {
      mobil: 'ende',
      filter: { type: 'multi-select', order: 4, optional: true, options: Object.entries(staende).map(([value, { text }]) => ({ value, label: text })) },
    },
  }),
]

const lokal = lokaleQuery<Buchung>(
  { zeilen: computed(() => buchungen.value ?? []), isFetching, refetch },
  {
    sortierung: {
      datum: ({ datum }) => datum.getTime(),
      betreff: ({ betreff }) => betreff,
      gegenueber: ({ gegenueber }) => gegenueber,
      posten: ({ posten }) => posten?.name ?? '',
      zahlweg: ({ zahlweg }) => zahlwegNamen[zahlweg],
      richtung: seite('AUSGABE'),
      einnahme: seite('EINNAHME'),
      stand: ({ stand }) => staende[stand].text,
    },
    filter: {
      betreff: ({ betreff, gegenueber }, wert: string) => `${betreff} ${gegenueber}`.toLowerCase().includes(wert.trim().toLowerCase()),
      posten: ({ posten }, wert: string[]) => posten !== null && wert.includes(posten.id),
      zahlweg: ({ zahlweg }, wert: string[]) => wert.includes(zahlweg),
      beleg: ({ belege, belegFehlt }, wert: string) => (wert === 'fehlt' ? belegFehlt : belege.length > 0),
      stand: ({ stand }, wert: string[]) => wert.includes(stand),
      richtung: ({ richtung }, wert: string) => richtung === wert,
    },
  }
)

const erfasst = ref(false)
const geoeffnet = ref<string>()
const buchung = computed(() => buchungen.value?.find(({ id }) => id === geoeffnet.value))
function oeffnen({ id, reisekostenId }: Buchung) {
  if (reisekostenId) router.push({ name: 'Reisekosten prüfen', params: { veranstaltungId: veranstaltungId.value, reisekostenId } })
  else geoeffnet.value = id
}
const ablage = useTemplateRef('ablage')
</script>

<template>
  <FinanzenRahmen
    :beschreibung="
      ansicht === 'eingang'
        ? 'Belege sammeln, sobald sie anfallen, auch Monate vor der Veranstaltung. Zugeordnet wird später.'
        : 'Rechnungen, Quittungen und Auslagen. Jeder Beleg gehört zu einem Posten der Kalkulation.'
    "
  >
    <template #aktionen>
      <template v-if="ansicht === 'eingang'">
        <Button
          v-if="bearbeitbar"
          class="flex items-center"
          @click="ablage?.hochladen()"
        >
          <PlusIcon class="size-5" />
          <span>Beleg hochladen</span>
        </Button>
      </template>
      <template v-else>
        <ExportKnopf :href="exportLink('sheet/buchungen', { veranstaltungId })" />
        <Button
          v-if="bearbeitbar"
          class="flex items-center"
          @click="erfasst = true"
        >
          <PlusIcon class="size-5" />
          <span>Beleg erfassen</span>
        </Button>
      </template>
    </template>

    <Umschalter
      v-model="ansicht"
      class="mb-5"
      label="Ansicht"
      :optionen="[
        { wert: 'buchungen', text: 'Buchungen' },
        { wert: 'eingang', text: `Eingang (${eingang?.length ?? 0})` },
      ]"
    />
    <Belegeingang
      v-if="ansicht === 'eingang'"
      ref="ablage"
    />
    <template v-else>
      <Hinweis
        v-if="eingang && (eingang.length > 0 || ohneBeleg > 0)"
        art="warnung"
        class="mb-5"
      >
        <span class="flex flex-wrap items-center justify-between gap-3">
          <span>
            <template v-if="eingang.length > 0">
              <strong class="font-semibold">{{ mehrzahl(eingang.length, 'Beleg', 'Belege') }} im Eingang</strong>
              {{ eingang.length === 1 ? 'ist' : 'sind' }} noch keiner Buchung zugeordnet.
            </template>
            <template v-if="ohneBeleg > 0">
              {{ ohneBeleg === 1 ? '1 Buchung hat' : `${ohneBeleg} Buchungen haben` }} noch keinen Beleg.
            </template>
          </span>
          <Button
            v-if="eingang.length > 0 && bearbeitbar"
            color="outline"
            klein
            :to="{ name: 'Finanzen Beleg zuordnen', params: { veranstaltungId, belegId: eingang[0]!.id } }"
            >Belege zuordnen</Button
          >
        </span>
      </Hinweis>
      <DataTable
        v-model:filters="filter"
        :query="lokal"
        :columns="columns"
        :initial-pagination="{ pageIndex: 0, pageSize: 25 }"
        :einheit="['Beleg', 'Belege']"
        :is-active="({ id }) => id === geoeffnet"
        @click="oeffnen"
      />
    </template>
    <BuchungNeuDialog
      v-if="erfasst"
      @close="erfasst = false"
    />
    <BuchungSheet
      v-if="buchung"
      :key="buchung.id"
      :buchung="buchung"
      @close="geoeffnet = undefined"
    />
  </FinanzenRahmen>
</template>
