<script setup lang="ts">
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { h, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { apiClient } from '@/api'
import DataTable, { type Query } from '@/components/Table/DataTable.vue'
import initialData from '@/components/Table/initialData'
import { toTableInput } from '@/components/Table/tableInput'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { rollenzeitraum } from '@/helpers/rollenzeitraum'
import { tagText } from '@/helpers/wann'
import type { RouterInput, RouterOutput } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import RolleAendern from './RolleAendern.vue'

type Vergabe = RouterOutput['rolle']['vergaben']['data'][number]

const { ansicht, ausschnitt } = defineProps<{
  /** Alle Vergaben, das Team einer Veranstaltung oder die Personen einer Gliederung */
  ansicht: 'alle' | 'team' | 'gliederung'
  ausschnitt: RouterInput['rolle']['vergaben']['ausschnitt']
}>()

const offen = ref<Vergabe>()
const name = ({ account: { person } }: Vergabe) => `${person.firstname} ${person.lastname}`
const link = 'font-semibold text-primary-700 underline dark:text-primary-400'

async function rollenOptionen() {
  const { rollen } =
    ansicht === 'alle' ? await apiClient.rolle.list.query() : { rollen: await apiClient.rolle.vergebbar.query(ausschnitt) }
  return [
    ...(ansicht === 'alle' ? [{ value: null as unknown as string, label: 'System Admin' }] : []),
    ...rollen.map(({ id, name }) => ({ value: id, label: name })),
  ]
}

const foto = (vergabe: Vergabe, cssClasses: string) =>
  h(UserLogo, { name: name(vergabe), photoId: vergabe.account.person.photoId, cssClasses })

const column = createColumnHelper<Vergabe>()
const columns = [
  column.display({
    id: 'foto',
    size: 10,
    header: 'Foto',
    cell: ({ row: { original } }) => foto(original, 'size-10'),
    meta: { hidden: ansicht !== 'team', mobil: 'bild' },
  }),
  column.accessor(name, {
    id: 'person',
    header: 'Person',
    enableColumnFilter: ansicht !== 'gliederung',
    enableSorting: true,
    cell: ({ row, table }) => {
      const vergabe = row.original
      if (ansicht === 'team') return name(vergabe)
      // Weitere Rollen derselben Person stehen blass darunter
      const vorige = table.getRowModel().rows[row.index - 1]?.original
      if (vorige?.account.id === vergabe.account.id) {
        return h('span', { class: 'text-slate-600 dark:text-gray-400 md:pl-[45px]' }, name(vergabe))
      }
      return h('span', { class: 'flex items-center gap-[11px]' }, [
        foto(vergabe, 'size-[34px] shrink-0 max-md:hidden'),
        h('span', { class: 'min-w-0' }, [
          h('span', { class: 'block font-semibold' }, name(vergabe)),
          h('span', { class: 'block break-all text-sm font-normal text-slate-600 dark:text-gray-400' }, vergabe.account.email),
        ]),
      ])
    },
    meta: { mobil: 'titel', filter: { type: 'text' } },
  }),
  column.accessor('rolle.name', {
    id: 'rolle',
    header: 'Rolle',
    enableColumnFilter: ansicht !== 'gliederung',
    enableSorting: true,
    cell: ({ getValue }) => (ansicht === 'gliederung' ? getValue() : h('b', { class: 'font-semibold' }, getValue())),
    meta: { mobil: 'text', filter: { type: 'multi-select', options: rollenOptionen } },
  }),
  column.accessor('giltFuer.name', {
    id: 'giltFuer',
    header: 'Gilt für',
    enableColumnFilter: ansicht === 'alle',
    enableSorting: true,
    meta: {
      hidden: ansicht !== 'alle',
      mobil: ansicht === 'alle' ? 'text' : false,
      filter: {
        type: 'multi-select',
        order: 1,
        options: [
          { value: 'plattform', label: 'Alles' },
          { value: 'veranstaltung', label: 'Einzelne Veranstaltung' },
          { value: 'gliederung', label: 'Gliederung' },
        ],
      },
    },
  }),
  column.accessor((vergabe) => zeitraum(vergabe), {
    id: 'zeitraum',
    header: ansicht === 'team' ? 'Zugriff' : 'Zeitraum',
    enableSorting: true,
    cell: ({ getValue, row: { original } }) =>
      h('span', { class: { 'text-slate-600 dark:text-gray-400': ansicht === 'alle' && !original.von && !original.bis } }, getValue()),
    meta: { hidden: ansicht === 'gliederung', mobil: ansicht === 'gliederung' ? false : 'text' },
  }),
  column.accessor('seit', {
    header: 'Seit',
    enableSorting: true,
    cell: ({ getValue }) => {
      const seit = getValue()
      return seit ? dayjs(seit).format('DD.MM.YYYY') : ''
    },
    meta: { hidden: ansicht !== 'gliederung', mobil: ansicht === 'gliederung' ? undefined : false },
  }),
  column.accessor('account.lastLoginAt', {
    id: 'zuletzt',
    header: 'Zuletzt angemeldet',
    enableSorting: true,
    cell: ({ getValue }) => tagText(getValue()) ?? 'Noch nie',
    meta: { hidden: ansicht !== 'gliederung', mobil: false },
  }),
  column.accessor((vergabe) => (vergabe.von || vergabe.bis ? 'befristet' : 'unbefristet'), {
    id: 'befristung',
    header: 'Befristung',
    enableColumnFilter: ansicht !== 'gliederung',
    meta: {
      hidden: false,
      optional: true,
      mobil: false,
      filter: {
        type: 'select',
        order: 2,
        optional: ansicht === 'team',
        options: [
          { value: 'unbefristet', label: 'Unbefristet' },
          { value: 'befristet', label: 'Befristet' },
          { value: 'abgelaufen', label: 'Abgelaufen' },
        ],
      },
    },
  }),
  column.display({
    id: 'aktionen',
    header: '',
    cell: ({ row: { original } }) => {
      if (original.selbst) return ansicht === 'gliederung' ? 'Das bist du' : ''
      if (original.art === 'admin') {
        const to = { name: 'Verwaltung Accountdetails', params: { accountId: original.account.id } }
        return h(RouterLink, { to, class: link, 'aria-label': `Account von ${name(original)} ändern` }, () => 'Ändern')
      }
      if (!original.aenderbar) return ''
      return h(
        'button',
        {
          type: 'button',
          class: link,
          'aria-label': `${original.rolle.name} von ${name(original)} ändern`,
          onClick: () => (offen.value = original),
        },
        'Ändern'
      )
    },
  }),
]

function zeitraum(vergabe: Vergabe) {
  const text = rollenzeitraum(vergabe, ansicht === 'team' ? 'ganze Veranstaltung' : undefined)
  const abgelaufen = !vergabe.aktiv && vergabe.bis !== null && dayjs(vergabe.bis).isBefore(dayjs(), 'day')
  return abgelaufen ? `${text}, abgelaufen` : text
}

const query: Query<Vergabe> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['rolle', 'vergaben', ausschnitt, pagination, filter, orderBy],
    queryFn: () => apiClient.rolle.vergaben.query({ ausschnitt, table: toTableInput(pagination, filter, orderBy) }),
    initialData: { ...initialData, personen: 0 },
    placeholderData: keepPreviousData,
  })
</script>

<template>
  <DataTable
    :query="query"
    :columns="columns"
    :initial-sort="[{ id: 'person', desc: false }]"
    :initial-pagination="ansicht === 'gliederung' ? { pageIndex: 0, pageSize: 50 } : undefined"
    :hide-pagination="ansicht === 'gliederung'"
    :ohne-leiste="ansicht === 'gliederung'"
    nur-lesen
  />
  <RolleAendern
    v-if="offen"
    :key="offen.id"
    :vergabe="offen"
    @close="offen = undefined"
  />
</template>
