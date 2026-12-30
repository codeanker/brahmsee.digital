<script setup lang="ts">
import type { RouterOutput } from '@codeanker/api'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { computed, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import DataTable, { type Query } from '@/components/Table/DataTable.vue'
import { toOption } from '@/components/Table/filterOptions'
import initialData from '@/components/Table/initialData'
import { toTableInput } from '@/components/Table/tableInput'
import Badge from '@/components/UIComponents/Badge.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import { flaecheText, gewichtText } from '../Unterbringung/zelte'
import ZeltSheet from './ZeltSheet.vue'

type Zelt = RouterOutput['zelt']['table']['data'][number]

const queryClient = useQueryClient()
const zahlenQuery = { queryKey: ['zelt', 'zahlen'], queryFn: () => apiClient.zelt.zahlen.query() }
const { data: zahlen } = useQuery({ ...zahlenQuery, meta: { seite: true } })
const leiste = computed(() => {
  if (!zahlen.value) return []
  const { zelte, schlafplaetze, defekt, naechsterEinsatz } = zahlen.value
  return [
    { text: 'Zelte', wert: zelte },
    { text: 'Schlafplätze', wert: schlafplaetze },
    { text: 'defekt', wert: defekt, farbe: defekt > 0 ? ('schlecht' as const) : undefined },
    ...(naechsterEinsatz ? [{ text: `für ${naechsterEinsatz.name}`, wert: naechsterEinsatz.anzahl }] : []),
  ]
})

const column = createColumnHelper<Zelt>()
const rechts = { header: '[&>*]:justify-end', body: 'text-right whitespace-nowrap tabular-nums' }
const columns = [
  column.accessor('zelttyp.name', {
    id: 'zelttyp',
    header: 'Zelttyp',
    enableColumnFilter: true,
    meta: {
      filter: {
        type: 'multi-select',
        order: 1,
        options: async () => (await apiClient.zelt.typen.query()).map(({ id, name }) => ({ value: id, label: name })),
      },
    },
  }),
  column.accessor('anzahl', {
    header: 'Anzahl',
    cell: ({ getValue, row }) => [getValue(), h('span', { class: 'md:hidden' }, ` ${row.original.anzahl === 1 ? 'Zelt' : 'Zelte'}`)],
    meta: { class: rechts, mobil: 'text' },
  }),
  column.accessor('zelttyp.plaetze', {
    header: 'Plätze je Zelt',
    meta: { class: rechts },
  }),
  column.accessor(({ zelttyp }) => flaecheText(zelttyp.flaeche), {
    id: 'flaeche',
    header: 'Fläche je Zelt',
    meta: { class: rechts, mobil: false },
  }),
  column.accessor(({ zelttyp }) => gewichtText(zelttyp.gewicht), {
    id: 'gewicht',
    header: 'Gewicht je Zelt',
    meta: { class: rechts, mobil: false },
  }),
  column.accessor('zustand', {
    header: 'Zustand',
    enableColumnFilter: true,
    cell: ({ getValue, row }) =>
      getValue() === 'DEFEKT'
        ? h(Badge, { color: 'danger', text: row.original.mangel ?? 'Defekt' })
        : h(Badge, { color: 'secondary', text: 'Einsatzbereit' }),
    meta: {
      mobil: 'ende',
      filter: {
        type: 'multi-select',
        order: 2,
        options: [
          { value: 'EINSATZBEREIT', label: 'Einsatzbereit' },
          { value: 'DEFEKT', label: 'Defekt' },
        ],
      },
    },
  }),
  column.accessor('naechsterEinsatz', {
    id: 'einsatz',
    header: 'Nächster Einsatz',
    enableColumnFilter: true,
    cell({ getValue }) {
      const einsatz = getValue()
      if (einsatz) return `${einsatz.veranstaltung.name}: ${einsatz.anzahl}`
      return h('span', { class: 'text-slate-600 dark:text-gray-400' }, 'nicht eingeplant')
    },
    meta: {
      filter: {
        type: 'select',
        label: 'Einsatz',
        optional: true,
        options: [
          { value: 'vorhanden', label: 'Eingeplant' },
          { value: 'fehlt', label: 'Nicht eingeplant' },
        ],
      },
    },
  }),
  column.accessor(({ gliederung }) => gliederung?.name ?? 'Landesverband', {
    id: 'gehoert',
    header: 'Gehört',
    enableColumnFilter: true,
    meta: {
      optional: true,
      mobil: false,
      filter: {
        type: 'multi-select',
        options: async () =>
          (await queryClient.fetchQuery(zahlenQuery)).besitzer.map(({ id, name, anzahl }) =>
            toOption({ id, name, count: anzahl })
          ),
      },
    },
  }),
  column.display({
    id: 'search',
    header: 'Suche',
    enableColumnFilter: true,
    enableHiding: false,
    meta: { optional: true, mobil: false, filter: { type: 'text', label: 'Gliederung oder Zelttyp' } },
  }),
]

// Die Zelte stehen immer nach Besitzer und Größe, zuerst die vom Landesverband
const query: Query<Zelt> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['zelt', 'table', pagination, filter, orderBy],
    queryFn: () => apiClient.zelt.table.query({ ...toTableInput(pagination, filter, orderBy), orderBy: undefined }),
    initialData,
    placeholderData: keepPreviousData,
  })

const route = useRoute()
const router = useRouter()
/** Zelt, das in der Blende geöffnet ist, oder `neu` */
const zeltId = computed(() => (route.params.zeltId as string | undefined) || undefined)
const oeffnen = (id?: string) => router.push({ name: 'Zelte Bestand', params: { zeltId: id ?? '' } })
</script>

<template>
  <div>
    <Kennzahlen :zahlen="leiste" />
    <DataTable
      :query="query"
      :columns="columns"
      :initial-pagination="{ pageIndex: 0, pageSize: 50 }"
      :group-by="({ gliederung }) => gliederung?.name ?? 'Landesverband'"
      :group-info="({ besitzerAnzahl }) => String(besitzerAnzahl)"
      group-info-spalte="anzahl"
      :einheit="['Eintrag', 'Einträge']"
      :is-active="({ id }) => id === zeltId"
      @click="({ id }) => oeffnen(id)"
    />
    <ZeltSheet
      v-if="zeltId"
      :key="zeltId"
      :zelt-id="zeltId === 'neu' ? undefined : zeltId"
      @close="oeffnen()"
    />
  </div>
</template>
