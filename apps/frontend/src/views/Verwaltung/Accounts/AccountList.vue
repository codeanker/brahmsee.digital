<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'

import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'

import { apiClient } from '@/api'
import DataTable, { type Query } from '@/components/Table/DataTable.vue'
import initialData from '@/components/Table/initialData'
import { mappingOptions } from '@/components/Table/filterOptions'
import { toTableInput } from '@/components/Table/tableInput'
import Badge from '@/components/UIComponents/Badge.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import type { StatusColors } from '@/helpers/getAccountStatusColors'
import { type AccountStatus, AccountStatusMapping, type Role, roleMapping, type RouterOutput } from '@codeanker/api'
import { formatDate } from '@codeanker/helpers'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { h } from 'vue'
import { useRouter } from 'vue-router'
import { roleColors } from '@/helpers/constants'

const { setTitle } = useRouteTitle()
setTitle('Accounts')

type Account = RouterOutput['account']['verwaltungList']['data'][number]

const statusColors: Record<AccountStatus, StatusColors> = {
  AKTIV: 'secondary',
  DEAKTIVIERT: 'danger',
  OFFEN: 'warning',
}

const column = createColumnHelper<Account>()
const columns = [
  column.accessor('person.photoId', {
    id: 'foto',
    size: 10,
    header: 'Foto',
    cell({ row: { original } }) {
      return h(UserLogo, {
        firstname: original.person.firstname,
        lastname: original.person.lastname,
        photoId: original.person.photoId,
        cssClasses: 'h-10 w-10',
      })
    },
  }),
  column.accessor(({ person }) => `${person.firstname} ${person.lastname}`, {
    id: 'search',
    header: 'Person',
    enableColumnFilter: true,
    enableSorting: true,
    meta: { mobil: 'titel', sortKey: 'person_lastname', filter: { type: 'text', label: 'Name oder E-Mail' } },
  }),
  column.accessor('email', { header: 'E-Mail', enableSorting: true, meta: { mobil: 'text' } }),
  column.accessor('role', {
    header: 'Rolle',
    enableColumnFilter: true,
    enableSorting: true,
    cell({ getValue }) {
      const role = getValue<Role>()
      return h(Badge, { text: roleMapping[role].human, color: roleColors[role] })
    },
    meta: { mobil: 'text', filter: { type: 'multi-select', options: mappingOptions(roleMapping) } },
  }),
  column.accessor('status', {
    header: 'Status',
    enableColumnFilter: true,
    enableSorting: true,
    cell({ getValue }) {
      const status = getValue<AccountStatus>()
      return h(Badge, { text: AccountStatusMapping[status].human, color: statusColors[status] })
    },
    meta: { filter: { type: 'multi-select', options: mappingOptions(AccountStatusMapping) } },
  }),
  column.accessor('activatedAt', {
    header: 'Aktiviert am',
    enableColumnFilter: true,
    enableSorting: true,
    cell: ({ getValue }) => formatDate(getValue()) || 'Noch nicht',
    meta: { mobil: false, filter: { type: 'date-range', optional: true } },
  }),
  column.accessor(({ isc }) => (isc ? 'ISC' : 'Passwort'), {
    id: 'login',
    header: 'Anmeldung über',
    enableColumnFilter: true,
    meta: {
      optional: true,
      filter: {
        type: 'select',
        optional: true,
        options: [
          { label: 'Passwort', value: 'passwort' },
          { label: 'ISC', value: 'isc' },
        ],
      },
    },
  }),
]

const query: Query<Account> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['account', pagination, filter, orderBy],
    queryFn: () => apiClient.account.verwaltungList.query(toTableInput(pagination, filter, orderBy)),
    initialData,
    placeholderData: keepPreviousData,
  })

const router = useRouter()

function onClick(account: Account) {
  router.push({ name: 'Verwaltung Accountdetails', params: { accountId: account.id } })
}
</script>

<template>
  <PageHeader
    title="Accounts"
    description="Zugänge zur Plattform. Jeder Account gehört zu einer Person."
  >
    <Button
      class="flex items-center"
      :to="{ name: 'Verwaltung Account erstellen' }"
    >
      <PlusIcon class="size-5" />
      <span>Account anlegen</span>
    </Button>
  </PageHeader>

  <DataTable
    :query="query"
    :columns="columns"
    @click="onClick"
  />
</template>
