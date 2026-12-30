<script setup lang="ts">
import { useRouter } from 'vue-router'

import { apiClient } from '@/api'
import type { StatusColors } from '@/helpers/getAccountStatusColors'
import { UnterveranstaltungTypeMapping, type RouterOutput } from '@codeanker/api'
import { formatCurrency, formatDate } from '@codeanker/helpers'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { h } from 'vue'
import DataTable, { type Query } from '../Table/DataTable.vue'
import { mappingOptions } from '../Table/filterOptions'
import initialData from '../Table/initialData'
import { toTableInput } from '../Table/tableInput'
import BelegungsBalken from '../UIComponents/BelegungsBalken.vue'
import Badge from '../UIComponents/Badge.vue'
import DataGridDoubleLineCell from '../DataGridDoubleLineCell.vue'

const props = defineProps<{
  mode?:
    | {
        entity: 'veranstaltung'
        veranstaltungId: string
      }
    | {
        entity: 'gliederung'
        gliederungId: string
      }
}>()

type Unterveranstaltung = RouterOutput['unterveranstaltung']['list']['data'][number]

const router = useRouter()

const status: Record<'geplant' | 'laeuft' | 'beendet', { label: string; color: StatusColors }> = {
  geplant: { label: 'Geplant', color: 'muted' },
  laeuft: { label: 'Anmeldung läuft', color: 'secondary' },
  beendet: { label: 'Beendet', color: 'muted' },
}

function getStatus(meldebeginn: Date, meldeschluss: Date) {
  const now = new Date()
  if (meldebeginn > now) return 'geplant'
  return meldeschluss < now ? 'beendet' : 'laeuft'
}

const column = createColumnHelper<Unterveranstaltung>()
const columns = [
  column.accessor('veranstaltung.name', {
    id: 'veranstaltung',
    header: 'Veranstaltung',
    enableSorting: true,
    meta: { hidden: props.mode?.entity === 'veranstaltung', sortKey: 'veranstaltung_name' },
  }),
  column.accessor('gliederung.name', {
    id: 'gliederungName',
    header: 'Ausschreibung',
    enableColumnFilter: true,
    enableSorting: true,
    cell({ row: { original } }) {
      return h(DataGridDoubleLineCell, { title: original.gliederung.name, message: original.beschreibung ?? '' })
    },
    meta: {
      hidden: props.mode?.entity === 'gliederung',
      sortKey: 'gliederung_name',
      filter: { type: 'text', label: 'Name' },
    },
  }),
  column.accessor('type', {
    header: 'Typ',
    enableColumnFilter: true,
    enableSorting: true,
    cell({ getValue }) {
      const { human } = UnterveranstaltungTypeMapping[getValue()]
      return getValue() === 'CREW' ? h(Badge, { text: human, color: 'warning' }) : human
    },
    meta: { mobil: false, filter: { type: 'multi-select', options: mappingOptions(UnterveranstaltungTypeMapping) } },
  }),
  column.accessor('bestaetigt', {
    id: 'belegung',
    header: 'Belegung',
    size: 220,
    enableSorting: true,
    cell: ({ row: { original } }) =>
      h(BelegungsBalken, { belegt: original.bestaetigt, plaetze: original.maxTeilnehmende }),
    meta: { mobil: false },
  }),
  column.accessor('offen', {
    header: 'Offen',
    enableSorting: true,
    cell: ({ getValue }) => (getValue() > 0 ? h(Badge, { text: String(getValue()), color: 'warning' }) : '0'),
    meta: { mobil: false },
  }),
  column.display({
    id: 'mobilBelegung',
    header: 'Belegung',
    cell: ({ row: { original } }) =>
      `${original.bestaetigt} / ${original.maxTeilnehmende} bestätigt, ${original.offen} offen`,
    meta: { hidden: true, mobil: 'text' },
  }),
  column.accessor('meldeschluss', {
    header: 'Meldeschluss',
    enableColumnFilter: true,
    enableSorting: true,
    cell: ({ getValue }) => formatDate(getValue()),
    meta: { mobil: false, filter: { type: 'date-range', optional: true } },
  }),
  column.accessor('teilnahmegebuehr', {
    header: 'Gebühr',
    enableSorting: true,
    cell: ({ getValue }) => formatCurrency(getValue()),
    meta: { mobil: false },
  }),
  column.accessor('veroeffentlicht', {
    header: 'Marketingseite',
    enableColumnFilter: true,
    enableSorting: true,
    cell: ({ getValue }) =>
      h(Badge, getValue() ? { text: 'Veröffentlicht', color: 'secondary' } : { text: 'Entwurf', color: 'muted' }),
    meta: {
      mobil: 'ende',
      filter: {
        type: 'select',
        optional: true,
        options: [
          { value: 'ja', label: 'Veröffentlicht' },
          { value: 'nein', label: 'Entwurf' },
        ],
      },
    },
  }),
  column.accessor(({ meldebeginn, meldeschluss }) => getStatus(meldebeginn, meldeschluss), {
    id: 'status',
    header: 'Status',
    enableColumnFilter: true,
    cell({ getValue }) {
      const { label, color } = status[getValue()]
      return h(Badge, { text: label, color })
    },
    meta: {
      optional: true,
      mobil: false,
      filter: { type: 'select', options: Object.entries(status).map(([value, { label }]) => ({ value, label })) },
    },
  }),
]

const query: Query<Unterveranstaltung> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['unterveranstaltung', 'list', props.mode, pagination, filter, orderBy],
    queryFn: () =>
      apiClient.unterveranstaltung.list.query({
        mode: props.mode
          ? props.mode.entity === 'veranstaltung'
            ? { mode: props.mode.entity, veranstaltungId: props.mode.veranstaltungId }
            : { mode: props.mode.entity, gliederungId: props.mode.gliederungId }
          : undefined,
        table: toTableInput(pagination, filter, orderBy),
      }),
    initialData,
    placeholderData: keepPreviousData,
  })

function onClick(unterveranstaltung: Unterveranstaltung) {
  router.push({ name: 'UnterveranstaltungDetail', params: { unterveranstaltungId: unterveranstaltung.id } })
}
</script>

<template>
  <DataTable
    :query="query"
    :columns="columns"
    @click="onClick"
  />
</template>
