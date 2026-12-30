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
import Badge from '@/components/UIComponents/Badge.vue'
import { darfPlattform } from '@/composables/useRechte'
import { useRouteTitle } from '@/composables/useRouteTitle'
import GliederungBearbeiten from './GliederungBearbeiten.vue'
import { computed, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { type RouterOutput } from '@codeanker/api'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'

const { setTitle } = useRouteTitle()
setTitle('Gliederungen')

const route = useRoute()
const router = useRouter()

type Gliederung = RouterOutput['gliederung']['list']['data'][number]

const column = createColumnHelper<Gliederung>()
const columns = [
  column.accessor('name', {
    id: 'search',
    header: 'Name',
    enableColumnFilter: true,
    enableSorting: true,
    meta: { sortKey: 'name', filter: { type: 'text', label: 'Name oder EDV-Nummer' } },
  }),
  column.accessor('edv', { header: 'EDV-Nummer', enableSorting: true, meta: { mobil: 'text' } }),
  column.accessor('domain', {
    header: 'Domain',
    enableColumnFilter: true,
    enableSorting: true,
    meta: { mobil: 'text', filter: { type: 'select', optional: true, options: vorhandenOptions } },
  }),
  column.accessor('_count.GliederungToAccount', {
    id: 'verantwortliche',
    header: 'Verantwortliche',
    enableColumnFilter: true,
    cell: ({ getValue }) => getValue() || h(Badge, { color: 'danger', text: 'Niemand' }),
    meta: { filter: { type: 'select', options: vorhandenOptions } },
  }),
  column.accessor('_count.unterveranstaltungen', {
    id: 'ausschreibungen',
    header: 'Ausschreibungen',
    enableColumnFilter: true,
    enableSorting: true,
    meta: {
      sortKey: 'unterveranstaltungen__count',
      filter: { type: 'select', optional: true, options: vorhandenOptions },
    },
  }),
]

const query: Query<Gliederung> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['gliederung', pagination, filter, orderBy],
    queryFn: () => apiClient.gliederung.list.query(toTableInput(pagination, filter, orderBy)),
    initialData,
    placeholderData: keepPreviousData,
  })

const { data: zahlen } = useQuery({
  queryKey: ['gliederung', 'zahlen'],
  queryFn: () => apiClient.gliederung.zahlen.query(),
})
const beschreibung = computed(() => {
  if (!zahlen.value) return ' '
  const { gesamt, naechste } = zahlen.value
  const text = `${gesamt} Gliederungen im Landesverband`
  return naechste ? `${text}, bei „${naechste.name}“ ${naechste.dabei === 1 ? 'ist 1' : `sind ${naechste.dabei}`} dabei` : text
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
      :description="beschreibung"
    >
      <Button
        v-if="darfPlattform('stammdaten.bearbeiten')"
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
      :initial-sort="[{ id: 'search', desc: false }]"
      @click="onClick"
    />

    <GliederungBearbeiten
      v-if="route.name === 'Verwaltung Gliederung Erstellen'"
      @close="router.push({ name: 'Verwaltung Alle Gliederungen' })"
      @saved="(id) => router.push({ name: 'Verwaltung Gliederungsdetails', params: { gliederungId: id } })"
    />
  </div>
</template>
