<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'

import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'

import { apiClient } from '@/api'
import type { Query } from '@/components/Table/DataTable.vue'
import DataTable from '@/components/Table/DataTable.vue'
import initialData from '@/components/Table/initialData'
import { toTableInput } from '@/components/Table/tableInput'
import { vorhandenOptions } from '@/components/Table/filterOptions'
import { darfPlattform } from '@/composables/useRechte'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { type RouterOutput } from '@codeanker/api'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import OrtBearbeiten from './OrtBearbeiten.vue'

const { setTitle } = useRouteTitle()
setTitle('Orte')

type Ort = RouterOutput['ort']['table']['data'][number]
type Address = Ort['address']

const column = createColumnHelper<Ort>()
const columns = [
  column.accessor('name', {
    id: 'search',
    header: 'Name',
    enableColumnFilter: true,
    enableSorting: true,
    meta: { sortKey: 'name', filter: { type: 'text', label: 'Name oder Adresse' } },
  }),
  column.accessor('address', {
    header: 'Adresse',
    enableSorting: true,
    cell({ getValue }) {
      const value = getValue<Address>()
      return value ? `${value.street} ${value.streetNumber}, ${value.zip} ${value.city}` : 'Keine Adresse angegeben'
    },
    meta: { mobil: 'text', sortKey: 'address_city' },
  }),
  column.accessor('_count.Veranstaltung', {
    id: 'veranstaltungen',
    header: 'Veranstaltungen',
    enableColumnFilter: true,
    meta: { filter: { type: 'select', optional: true, options: vorhandenOptions } },
  }),
]

const query: Query<Ort> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['ort', pagination, filter, orderBy],
    queryFn: () => apiClient.ort.table.query(toTableInput(pagination, filter, orderBy)),
    initialData,
    placeholderData: keepPreviousData,
  })

const route = useRoute()
const router = useRouter()

/** Ort, der in der Blende geöffnet ist */
const ortId = computed(() => route.params.ortId as string | undefined)
const schliessen = () => router.push({ name: 'Verwaltung Alle Orte' })

function onClick(ort: Ort) {
  router.push({ name: 'Verwaltung Ortdetails', params: { ortId: ort.id } })
}
</script>

<template>
  <div>
    <PageHeader
      title="Orte"
      description="Orte kannst du beim Anlegen einer Veranstaltung auswählen."
    >
      <Button
        v-if="darfPlattform('stammdaten.bearbeiten')"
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
      :initial-sort="[{ id: 'search', desc: false }]"
      :is-active="({ id }) => id === ortId"
      @click="onClick"
    />

    <OrtBearbeiten
      v-if="ortId || route.name === 'Verwaltung Ort erstellen'"
      :key="ortId"
      :ort-id="ortId"
      @close="schliessen"
    />
  </div>
</template>
