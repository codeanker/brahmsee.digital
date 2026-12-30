<script setup lang="ts">
import { createColumnHelper } from '@tanstack/vue-table'
import { computed, h } from 'vue'

import Auswahl from '@/components/BasicInputs/Auswahl.vue'
import DataTable from '@/components/Table/DataTable.vue'
import { lokaleQuery } from '@/components/Table/lokaleQuery'
import Badge from '@/components/UIComponents/Badge.vue'
import { mehrzahl } from '@/helpers/mehrzahl'
import { addiere, niemand, offen, personen, summen, zahlenText, type Zahlen } from './rechnen'
import { useUnterbringung } from './useUnterbringung'

const { bearbeitbar } = defineProps<{ bearbeitbar: boolean }>()
const emit = defineEmits<{ verlegen: [gruppeId: string, unterkunftId: string] }>()

const { plan, query } = useUnterbringung()

const zeilen = computed(() => {
  if (!plan.value) return []
  const { gruppen, unterkuenfte } = plan.value
  return gruppen
    .filter((gruppe) => personen(gruppe) > 0)
    .map((gruppe) => {
      const hier = unterkuenfte.filter(({ raeume }) =>
        raeume.some(({ belegungen }) => belegungen.some((b) => b.unterveranstaltungId === gruppe.id && personen(b) > 0))
      )
      const summe = summen({ raeume: hier.flatMap(({ raeume }) => raeume) })
      const fehlt = personen(offen(plan.value!, gruppe))
      const status = fehlt === 0 ? 'Verteilt' : hier.length === 0 ? 'Offen' : `${fehlt} offen`
      return { ...gruppe, unterkuenfte: hier, summe, status }
    })
    // Wer noch keinen Platz hat, steht oben
    .sort((a, b) => Number(a.status === 'Verteilt') - Number(b.status === 'Verteilt'))
})
type Zeile = (typeof zeilen.value)[number]

const dortNoch = ({ unterkuenfte, summe }: Zeile) => {
  if (unterkuenfte.length === 0) return ''
  return summe.zuViel > 0 ? `${summe.zuViel} zu viel` : `${summe.frei} frei`
}
const namen = ({ unterkuenfte }: Zeile) => unterkuenfte.map(({ name }) => name).join(', ')

const optionen = computed(() =>
  (plan.value?.unterkuenfte ?? []).map((unterkunft) => ({
    wert: unterkunft.id,
    text: `${unterkunft.name}, ${summen(unterkunft).frei} frei`,
  }))
)
const zusammen = computed<Zahlen>(() => (zeilen.value.length > 0 ? addiere(zeilen.value) : niemand))

const column = createColumnHelper<Zeile>()
const fuss = { header: 'text-left', footer: 'px-2.5 py-3 text-left font-semibold' }
const zahl = (art: keyof Zahlen, header: string) =>
  column.accessor(art, { header, enableSorting: true, footer: () => zusammen.value[art], meta: { mobil: false, class: fuss } })

const columns = [
  column.accessor('name', {
    header: 'Gliederung',
    enableSorting: true,
    footer: 'Zusammen',
    cell: ({ getValue }) => h('b', { class: 'font-semibold' }, getValue()),
    meta: { class: fuss },
  }),
  zahl('weiblich', 'Weiblich'),
  zahl('maennlich', 'Männlich'),
  zahl('divers', 'Divers'),
  column.accessor(personen, {
    id: 'personen',
    header: 'Personen',
    enableSorting: true,
    footer: () => personen(zusammen.value),
    cell: ({ getValue }) => h('b', { class: 'font-semibold' }, getValue()),
    meta: { mobil: false, class: fuss },
  }),
  column.display({
    id: 'angaben',
    cell: ({ row: { original } }) => {
      const rest = dortNoch(original)
      return `${mehrzahl(personen(original), 'Person', 'Personen')}: ${zahlenText(original)}${rest && `, dort noch ${rest}`}`
    },
    meta: { hidden: true, mobil: 'text' },
  }),
  column.accessor(namen, {
    id: 'unterkunft',
    header: 'Unterkunft',
    enableSorting: true,
    size: 280,
    cell: ({ row: { original }, getValue }) =>
      bearbeitbar
        ? h('div', { 'data-eigene-zeile': '' }, h(Auswahl, {
            class: 'relative z-10 min-w-48 max-md:mt-1.5',
            label: `Unterkunft für ${original.name}`,
            wert: original.unterkuenfte.length === 1 ? original.unterkuenfte[0]!.id : '',
            text: getValue(),
            platzhalter: 'Unterkunft wählen',
            offen: original.unterkuenfte.length === 0,
            optionen: optionen.value,
            onWaehlen: (id: string) => emit('verlegen', original.id, id),
          }))
        : getValue() || 'noch keine',
    meta: { mobil: 'text', class: { body: 'py-1.5' } },
  }),
  column.accessor(dortNoch, {
    id: 'frei',
    header: 'Dort noch',
    enableSorting: true,
    meta: { mobil: false },
    cell: ({ row: { original }, getValue }) =>
      h('span', { class: original.summe.zuViel > 0 ? 'text-red-700 dark:text-red-400' : '' }, getValue()),
  }),
  column.accessor('status', {
    header: 'Stand',
    enableSorting: true,
    cell: ({ getValue }) => h(Badge, { color: getValue() === 'Verteilt' ? 'secondary' : 'warning', text: getValue() }),
  }),
]

const lokal = lokaleQuery<Zeile>(
  { zeilen, isFetching: query.isFetching, refetch: query.refetch },
  {
    sortierung: {
      name: ({ name }) => name,
      weiblich: ({ weiblich }) => weiblich,
      maennlich: ({ maennlich }) => maennlich,
      divers: ({ divers }) => divers,
      personen,
      unterkunft: namen,
      frei: ({ summe }) => summe.frei - summe.zuViel,
      status: ({ status }) => status,
    },
  }
)
</script>

<template>
  <DataTable
    :query="lokal"
    :columns="columns"
    :initial-pagination="{ pageIndex: 0, pageSize: 500 }"
    storage-key="Unterbringung Gliederungen"
    ohne-leiste
    hide-pagination
    nur-lesen
  />
</template>
