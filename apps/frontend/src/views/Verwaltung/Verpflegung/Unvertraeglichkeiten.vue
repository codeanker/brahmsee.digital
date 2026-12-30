<script setup lang="ts">
import { createColumnHelper, type ColumnFiltersState } from '@tanstack/vue-table'
import { computed, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import DataTable from '@/components/Table/DataTable.vue'
import { lokaleQuery } from '@/components/Table/lokaleQuery'
import Badge from '@/components/UIComponents/Badge.vue'
import ChipKnopf from '@/components/UIComponents/ChipKnopf.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import {
  EssgewohnheitMapping,
  filtereUnvertraeglich,
  leseUnvertraeglichFilter,
  NahrungsmittelIntoleranzMapping,
  unvertraeglichkeiten,
} from '@codeanker/api'
import EssSymbol from './EssSymbol.vue'
import { angabenVon, type Betroffener } from './rechnen'
import { useUnvertraeglichkeiten } from './useUnvertraeglichkeiten'
import { useVerpflegung } from './useVerpflegung'

const route = useRoute()
const router = useRouter()
const { darfHier } = useAktiveVeranstaltung()
const { verpflegung, veranstaltungId, query } = useVerpflegung()
const { filter, alle, mahlzeiten, gliederungen, essensorte, ernaehrung } = useUnvertraeglichkeiten(verpflegung)

/** Die Filter stehen nur in der Adresse, unter den Namen der Spalten. Eine einzelne Auswahl ist Text, mehrere eine Liste. */
const einzeln = ['art', 'mahlzeit', 'suche']
const filterwerte = computed<ColumnFiltersState>({
  get: () =>
    Object.entries(filter.value)
      .filter(([, value]) => value !== undefined && value.length > 0)
      .map(([id, value]) => ({ id, value })),
  set: (werte) =>
    router.replace({
      query: Object.fromEntries(werte.map(({ id, value }) => [id, einzeln.includes(id) ? String(value) : [value].flat().join(',')])),
    }),
})

const schnellfilter = computed(() => {
  const uebrige = filtereUnvertraeglich(alle.value, { ...filter.value, art: undefined })
  return [
    { art: undefined, name: 'Alle', anzahl: uebrige.length },
    ...unvertraeglichkeiten.map((art) => ({
      art,
      name: art === 'WEITERE' ? 'Weitere' : NahrungsmittelIntoleranzMapping[art].human,
      anzahl: filtereUnvertraeglich(uebrige, { ...leseUnvertraeglichFilter({}), art }).length,
    })),
  ]
})
const waehle = (art?: string) => router.replace({ query: { ...route.query, art } })

const ort = ({ essensortId }: Betroffener) => verpflegung.value?.orte.find(({ id }) => id === essensortId)?.name ?? ''
const essen = ({ essgewohnheit }: Betroffener) => EssgewohnheitMapping[essgewohnheit].human
const badges = (person: Betroffener) =>
  h(
    'span',
    { class: 'flex flex-wrap gap-1' },
    angabenVon(person).map((text) => h(Badge, { key: text, color: 'warning', text }))
  )

const column = createColumnHelper<Betroffener>()
const columns = [
  column.display({
    id: 'foto',
    size: 66,
    header: 'Foto',
    cell: ({ row: { original } }) =>
      h(UserLogo, {
        firstname: original.firstname,
        lastname: original.lastname,
        photoId: original.photoId,
        personId: original.personId,
        cssClasses: 'size-9 max-md:size-[42px]',
      }),
    meta: { class: { body: 'py-2.5' } },
  }),
  column.accessor('name', {
    id: 'suche',
    header: 'Name',
    enableSorting: true,
    enableColumnFilter: true,
    meta: { mobil: 'titel', class: { body: 'whitespace-nowrap' }, filter: { type: 'text', label: 'Name' } },
  }),
  column.accessor('alter', { header: 'Alter', enableSorting: true, meta: { mobil: false } }),
  column.accessor('gruppe', {
    id: 'gliederung',
    header: 'Gliederung',
    enableSorting: true,
    enableColumnFilter: true,
    meta: { mobil: false, filter: { type: 'multi-select', order: 2, options: async () => gliederungen.value } },
  }),
  column.accessor(essen, {
    id: 'ernaehrung',
    header: 'Ernährung',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ row: { original }, getValue }) =>
      h('span', { class: 'flex items-center gap-1.5' }, [h(EssSymbol, { art: original.essgewohnheit }), getValue()]),
    meta: { mobil: false, filter: { type: 'multi-select', order: 3, options: ernaehrung } },
  }),
  column.accessor((person) => angabenVon(person).join(', '), {
    id: 'art',
    header: 'Unverträglichkeit',
    enableSorting: true,
    cell: ({ row: { original } }) => badges(original),
    meta: { mobil: false },
  }),
  column.accessor('hinweis', { header: 'Hinweis', meta: { mobil: false, class: { body: 'min-w-40 max-w-96 break-words' } } }),
  column.accessor(ort, {
    id: 'essensort',
    header: 'Essensort',
    enableSorting: true,
    enableColumnFilter: true,
    meta: { mobil: false, filter: { type: 'multi-select', order: 4, options: async () => essensorte.value } },
  }),
  column.accessor(({ mahlzeitIds }) => mahlzeitIds.length, {
    id: 'mahlzeit',
    header: 'Mahlzeiten',
    enableColumnFilter: true,
    meta: { optional: true, mobil: false, filter: { type: 'select', label: 'Mahlzeit', order: 1, options: async () => mahlzeiten.value } },
  }),
  // Auf dem Smartphone stehen die Angaben untereinander
  column.display({
    id: 'mobil',
    header: 'Angaben',
    cell: ({ row: { original } }) => [
      [original.alter === null ? '' : `${original.alter} Jahre`, original.gruppe, essen(original), ort(original)].filter(Boolean).join(', '),
      h('span', { class: 'mt-1.5 block' }, badges(original)),
      original.hinweis && h('span', { class: 'mt-1.5 block' }, original.hinweis),
    ],
    meta: { hidden: true, mobil: 'text' },
  }),
]

const lokal = lokaleQuery<Betroffener>(
  // Gefiltert wird nach denselben Regeln wie in der Excel-Datei
  {
    zeilen: computed(() => filtereUnvertraeglich(alle.value, filter.value)),
    isFetching: query.isFetching,
    refetch: query.refetch,
  },
  {
    sortierung: {
      suche: ({ lastname, firstname }) => `${lastname} ${firstname}`,
      alter: ({ alter }) => alter ?? -1,
      gliederung: ({ gruppe }) => gruppe,
      ernaehrung: essen,
      art: (person) => angabenVon(person).join(', '),
      essensort: ort,
    },
  }
)

const oeffnet = computed(() => darfHier('anmeldungen.ansehen'))
const oeffnen = ({ id }: Betroffener) =>
  oeffnet.value &&
  router.push({ name: 'Verwaltung Veranstaltung Anmeldung', params: { veranstaltungId: veranstaltungId.value, anmeldungId: id } })
</script>

<template>
  <div>
    <p v-if="!verpflegung?.namenSichtbar">Mit deiner Rolle siehst du die Mengen, aber keine Namen.</p>
    <template v-else>
      <div
        class="mb-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Unverträglichkeit"
      >
        <ChipKnopf
          v-for="{ art, name, anzahl } in schnellfilter"
          :key="name"
          :aktiv="filter.art === art"
          @click="waehle(art)"
          >{{ name }} <span class="font-normal tabular-nums">{{ anzahl }}</span></ChipKnopf
        >
      </div>
      <DataTable
        v-model:filters="filterwerte"
        :query="lokal"
        :columns="columns"
        :initial-pagination="{ pageIndex: 0, pageSize: 25 }"
        :einheit="['Person', 'Personen']"
        :nur-lesen="!oeffnet"
        @click="oeffnen"
      />
    </template>
  </div>
</template>
