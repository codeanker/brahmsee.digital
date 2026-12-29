<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'

import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'

import { apiClient } from '@/api'
import type { Query } from '@/components/Table/DataTable.vue'
import DataTable from '@/components/Table/DataTable.vue'
import initialData from '@/components/Table/initialData'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useRouter } from 'vue-router'
import { type RouterOutput } from '@codeanker/api'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'

const { setTitle } = useRouteTitle()
setTitle('Gliederungen')

const router = useRouter()

type Gliederung = RouterOutput['gliederung']['list']['data'][number]

const column = createColumnHelper<Gliederung>()
const columns = [
  column.accessor('name', {
    header: 'Name',
    enableColumnFilter: true,
    enableSorting: true,
  }),
  column.accessor('edv', {
    header: 'EDV Nummer',
    enableColumnFilter: true,
    enableSorting: true,
  }),
  column.accessor('domain', {
    header: 'Domain',
    enableColumnFilter: true,
    enableSorting: true,
  }),
]

const query: Query<Gliederung> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['gliederung', pagination, filter, orderBy],
    queryFn: () =>
      apiClient.gliederung.list.query({
        pagination: {
          pageIndex: pagination.value.pageIndex,
          pageSize: pagination.value.pageSize,
        },
        filter: filter.value.reduce((prev, curr) => {
          return {
            ...prev,
            [curr.id]: curr.value,
          }
        }, {}),
        orderBy: orderBy.value,
      }),
    initialData,
    placeholderData: keepPreviousData,
  })

function onClick(gliederung: Gliederung) {
  router.push({
    name: 'Verwaltung Gliederungsdetails',
    params: {
      gliederungId: gliederung.id,
    },
  })
}
</script>

<template>
  <div>
    <PageHeader
      title="Gliederungen"
      description="Alle Gliederungen, die Teilnehmende anmelden können."
    >
      <Button
        class="flex items-center"
        :to="{ name: 'Verwaltung Gliederung Erstellen' }"
      >
        <PlusIcon class="size-5" />
        <span>Gliederung anlegen</span>
      </Button>
    </PageHeader>

    <DataTable
      :query="query"
      :columns="columns"
      :initial-sort="[{ id: 'name', desc: false }]"
      @click="onClick"
    />
  </div>
</template>
