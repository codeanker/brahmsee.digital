<script setup lang="ts">
import type { RouterInput, RouterOutput } from '@codeanker/api'

import { apiClient } from '@/api'
import { DocumentDuplicateIcon } from '@heroicons/vue/24/outline'
import { formatDate } from '@codeanker/helpers'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { h } from 'vue'
import DataTable, { type Query } from '../Table/DataTable.vue'
import initialData from '../Table/initialData'
import Badge from '../UIComponents/Badge.vue'
import { toast } from 'vue-sonner'

type AnmeldeLink = RouterOutput['anmeldungLink']['list']['data'][number]

type TableInput = RouterInput['anmeldungLink']['list']['table']

type Props = {
  filter: RouterInput['anmeldungLink']['list']['section']
}

const props = defineProps<Props>()

async function ausschreibungen() {
  if (props.filter.type !== 'veranstaltung') return []
  const { veranstaltungId } = props.filter
  const liste = await apiClient.veranstaltung.ausschreibungen.query({ veranstaltungId })
  return liste.map(({ id, gliederung }) => ({ value: id, label: gliederung.name }))
}

const column = createColumnHelper<AnmeldeLink>()
const columns = [
  column.accessor('comment', {
    header: 'Bemerkung',
    enableColumnFilter: true,
    enableSorting: true,
  }),
  column.accessor('unterveranstaltung.gliederung.name', {
    id: 'unterveranstaltung_gliederung_name',
    header: 'Gliederung',
    enableSorting: true,
    enableColumnFilter: props.filter.type === 'veranstaltung',
    meta: {
      hidden: props.filter.type === 'unterveranstaltung',
      filter: { type: 'multi-select', order: 1, options: ausschreibungen },
    },
  }),
  column.accessor(({ createdBy }) => (createdBy ? `${createdBy.person.firstname} ${createdBy.person.lastname}` : 'Gelöschter Account'), {
    id: 'createdBy_person_lastname',
    header: 'Erstellt von',
    enableSorting: true,
  }),
  column.accessor('createdAt', {
    header: 'Erstellt am',
    enableColumnFilter: true,
    enableSorting: true,
    cell: ({ getValue }) => formatDate(getValue()),
    meta: { filter: { type: 'date-range', optional: true } },
  }),
  column.accessor('usedAt', {
    id: 'status',
    header: 'Status',
    enableColumnFilter: true,
    cell({ row: { original } }) {
      const { usedAt, anmeldung } = original
      return h('span', { class: 'inline-flex flex-wrap items-center gap-2' }, [
        h(Badge, { color: usedAt ? 'secondary' : 'warning', text: usedAt ? 'Verwendet' : 'Offen' }),
        anmeldung ? `${anmeldung.person.firstname} ${anmeldung.person.lastname}` : undefined,
      ])
    },
    meta: {
      filter: {
        type: 'select',
        options: [
          { label: 'Offen', value: 'unused' },
          { label: 'Verwendet', value: 'used' },
        ],
      },
    },
  }),
  column.display({
    id: 'aktionen',
    header: () => h('span', { class: 'sr-only' }, 'Aktionen'),
    size: 60,
    cell({ row: { original } }) {
      const hostname = original.unterveranstaltung.veranstaltung.hostname?.hostname
      if (original.usedAt !== null || !hostname) return null

      const url = `https://${hostname}/ausschreibung/${original.unterveranstaltung.id}/anmeldung?token=${original.accessToken}`
      return h(
        'button',
        {
          type: 'button',
          title: 'Link kopieren',
          'aria-label': `Link kopieren: ${original.comment || 'ohne Bemerkung'}`,
          class:
            'inline-flex rounded-lg border border-gray-200 dark:border-gray-700 p-2 hover:bg-gray-50 dark:hover:bg-gray-800',
          onClick: async () => {
            await navigator.clipboard.writeText(url)
            toast.success('Link in Zwischenablage kopiert')
          },
        },
        h(DocumentDuplicateIcon, { class: 'size-5' })
      )
    },
  }),
]

const query: Query<AnmeldeLink> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['anmeldeLink', props.filter, pagination, filter, orderBy],
    queryFn: () =>
      apiClient.anmeldungLink.list.query({
        section: props.filter,
        table: {
          pagination: {
            pageIndex: pagination.value.pageIndex,
            pageSize: pagination.value.pageSize,
          },
          filter: filter.value.reduce((prev, curr) => {
            return {
              ...prev,
              [curr.id === 'unterveranstaltung_gliederung_name' ? 'ausschreibung' : curr.id]: curr.value,
            }
          }, {}),
          orderBy: orderBy.value as TableInput['orderBy'],
        },
      }),
    initialData,
    placeholderData: keepPreviousData,
  })
</script>

<template>
  <DataTable
    :query="query"
    :columns="columns"
  />
</template>
