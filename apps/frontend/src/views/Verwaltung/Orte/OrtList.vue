<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'

import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'

import { apiClient } from '@/api'
import type { Query } from '@/components/Table/DataTable.vue'
import DataTable from '@/components/Table/DataTable.vue'
import initialData from '@/components/Table/initialData'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { type RouterOutput } from '@codeanker/api'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { useRouter } from 'vue-router'

const { setTitle } = useRouteTitle()
setTitle('Orte')

type Ort = RouterOutput['ort']['table']['data'][number]
type Address = Ort['address']

const column = createColumnHelper<Ort>()
const columns = [
  column.accessor('name', {
    header: 'Name',
    enableColumnFilter: true,
    enableSorting: true,
  }),
  column.accessor('address', {
    header: 'Adresse',
    cell({ getValue }) {
      const value = getValue<Address>()
      return value ? `${value.street} ${value.streetNumber}, ${value.zip} ${value.city}` : 'Keine Adresse angegeben'
    },
  }),
]

const query: Query<Ort> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['ort', pagination, filter, orderBy],
    queryFn: () =>
      apiClient.ort.table.query({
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

const router = useRouter()

function onClick(ort: Ort) {
  router.push({ name: 'Verwaltung Ortdetails', params: { ortId: ort.id } })
}
</script>

<template>
  <div>
    <PageHeader
      title="Orte"
      description="Orte, an denen Veranstaltungen stattfinden."
    >
      <Button
        class="flex items-center"
        :to="{ name: 'Verwaltung Ort erstellen' }"
      >
        <PlusIcon class="size-5" />
        <span>Ort anlegen</span>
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
