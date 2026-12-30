<script setup lang="ts">
import { apiClient } from '@/api'
import type { RouterOutput } from '@codeanker/api'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { h } from 'vue'
import { useRouter } from 'vue-router'
import type { Query } from '../Table/DataTable.vue'
import initialData from '../Table/initialData'
import UserLogo from '../UIComponents/UserLogo.vue'
import DataTable from '../Table/DataTable.vue'
import { formatAge } from '@/helpers/formatAge'
import { toOption, vorhandenOptions } from '../Table/filterOptions'
import { toTableInput } from '../Table/tableInput'

type Person = RouterOutput['person']['list']['data'][number]

const router = useRouter()

const column = createColumnHelper<Person>()
const columns = [
  column.accessor('photoId', {
    id: 'foto',
    size: 10,
    header: 'Foto',
    enableColumnFilter: true,
    cell({ row: { original } }) {
      return h(UserLogo, {
        firstname: original.firstname,
        lastname: original.lastname,
        photoId: original.photoId,
        cssClasses: 'h-10 w-10',
      })
    },
    meta: { filter: { type: 'select', optional: true, options: vorhandenOptions } },
  }),
  column.accessor(({ firstname, lastname }) => `${firstname} ${lastname}`, {
    id: 'name',
    header: 'Name',
    enableColumnFilter: true,
    enableSorting: true,
    meta: { sortKey: 'lastname', filter: { type: 'text', label: 'Name oder E-Mail' } },
  }),
  column.accessor('birthday', {
    id: 'alter',
    header: 'Alter',
    enableColumnFilter: true,
    enableSorting: true,
    sortDescFirst: true,
    invertSorting: true,
    cell: ({ getValue }) => formatAge(getValue()),
    meta: { mobil: 'text', sortKey: 'birthday', filter: { type: 'number-range' } },
  }),
  column.accessor('gliederung.name', {
    id: 'gliederung',
    header: 'Gliederung',
    enableColumnFilter: true,
    enableSorting: true,
    meta: {
      mobil: 'text',
      sortKey: 'gliederung_name',
      filter: {
        type: 'multi-select',
        options: async () => (await apiClient.person.filterOptions.query()).gliederungen.map(toOption),
      },
    },
  }),
  column.accessor('email', { header: 'E-Mail', enableSorting: true, meta: { mobil: false } }),
  column.accessor('telefon', { header: 'Telefon', meta: { optional: true } }),
  column.accessor('_count.anmeldungen', {
    id: 'anmeldungen',
    header: 'Anmeldungen',
    enableSorting: true,
    meta: { mobil: false, sortKey: 'anmeldungen__count' },
  }),
  column.accessor(({ account }) => (account ? 'Vorhanden' : 'Fehlt'), {
    id: 'account',
    header: 'Account',
    enableColumnFilter: true,
    meta: { optional: true, filter: { type: 'select', optional: true, options: vorhandenOptions } },
  }),
]

const query: Query<Person> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['person', pagination, filter, orderBy],
    queryFn: () => apiClient.person.list.query(toTableInput(pagination, filter, orderBy)),
    initialData,
    placeholderData: keepPreviousData,
  })

function onClick(person: Person) {
  router.push({ name: 'Verwaltung Persondetails', params: { personId: person.id } })
}
</script>

<template>
  <DataTable
    :query="query"
    :columns="columns"
    @click="onClick"
  />
</template>
