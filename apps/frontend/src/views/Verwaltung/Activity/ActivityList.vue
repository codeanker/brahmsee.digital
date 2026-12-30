<script setup lang="ts">
import { apiClient } from '@/api'
import DataTable, { type Query } from '@/components/Table/DataTable.vue'
import initialData from '@/components/Table/initialData'
import { toTableInput } from '@/components/Table/tableInput'
import Badge from '@/components/UIComponents/Badge.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { anmeldungRoute } from '@/composables/useAnmeldung'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { activityText } from '@/helpers/activityText'
import type { StatusColors } from '@/helpers/getAnmeldungStatusColors'
import router from '@/router'
import { type ActivityType, type RouterOutput } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { h } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

type Activity = RouterOutput['activity']['list']['data'][number]

const { setTitle } = useRouteTitle()
setTitle('Aktivität')

function colorFromType(type: ActivityType): StatusColors {
  switch (type) {
    case 'CREATE':
      return 'secondary'
    case 'UPDATE':
      return 'warning'
    case 'DELETE':
      return 'danger'
    default:
      return 'muted'
  }
}

const subjectLabels: Record<string, string> = {
  account: 'Account',
  anmeldung: 'Anmeldung',
  customFieldValues: 'Zusatzfeld',
  gliederung: 'Gliederung',
  gliederungtoaccount: 'Zugriffsanfrage',
  hostname: 'Webadresse',
  ort: 'Ort',
  person: 'Person',
  unterveranstaltung: 'Ausschreibung',
  veranstaltung: 'Veranstaltung',
}

function subjectLabel(type: string): string {
  return subjectLabels[type] ?? type
}

function subjectRoute({ subjectType, subjectId, subjectName, veranstaltungId }: Activity): RouteLocationRaw | undefined {
  // Ohne Namen gibt es den Datensatz nicht mehr
  if (!subjectId || subjectName === null) return undefined
  switch (subjectType) {
    case 'account':
      return { name: 'Verwaltung Accountdetails', params: { accountId: subjectId } }
    case 'anmeldung':
      return veranstaltungId
        ? anmeldungRoute({ type: 'veranstaltung', veranstaltungId }, subjectId)
        : undefined
    case 'gliederung':
      return { name: 'Verwaltung Gliederungsdetails', params: { gliederungId: subjectId } }
    case 'ort':
      return { name: 'Verwaltung Ortdetails', params: { ortId: subjectId } }
    case 'person':
      return { name: 'Verwaltung Persondetails', params: { personId: subjectId } }
    case 'unterveranstaltung':
      return { name: 'UnterveranstaltungDetail', params: { unterveranstaltungId: subjectId } }
    case 'veranstaltung':
      return { name: 'Verwaltung Veranstaltungsdetails', params: { veranstaltungId: subjectId } }
    default:
      return undefined
  }
}

function onClick(activity: Activity) {
  const to = subjectRoute(activity)
  if (to) router.push(to)
}

const column = createColumnHelper<Activity>()
const typeLabels: Record<ActivityType, string> = {
  CREATE: 'Erstellt',
  UPDATE: 'Aktualisiert',
  DELETE: 'Gelöscht',
  EMAIL: 'E-Mail versandt',
  OTHER: 'Sonstiges',
}

const columns = [
  column.accessor('createdAt', {
    header: 'Uhrzeit',
    size: 90,
    enableColumnFilter: true,
    enableSorting: true,
    cell: ({ getValue }) => dayjs(getValue()).format('HH:mm'),
    meta: { mobil: 'text', filter: { type: 'date-range', label: 'Zeitraum', order: 1 } },
  }),
  column.accessor('description', {
    header: 'Beschreibung',
    enableColumnFilter: true,
    cell: ({ getValue }) => activityText(getValue()),
    meta: { mobil: 'titel', filter: { type: 'text', label: 'Aktivität' } },
  }),
  column.accessor('type', {
    header: 'Typ',
    enableColumnFilter: true,
    enableSorting: true,
    cell: ({ getValue }) => h(Badge, { color: colorFromType(getValue()), text: typeLabels[getValue()] }),
    meta: {
      filter: {
        type: 'multi-select',
        options: Object.entries(typeLabels).map(([value, label]) => ({ value, label })),
      },
    },
  }),
  column.accessor('subjectType', {
    header: 'Betroffen',
    enableColumnFilter: true,
    enableSorting: true,
    cell({ row: { original } }) {
      const text = original.subjectName ?? subjectLabel(original.subjectType)
      const to = subjectRoute(original)
      return to ? h(RouterLink, { to, class: 'text-primary-700 dark:text-primary-400 underline' }, () => text) : text
    },
    meta: {
      filter: {
        type: 'multi-select',
        options: async () =>
          (await apiClient.activity.listSubjectTypes.query()).map((value) => ({ value, label: subjectLabel(value) })),
      },
    },
  }),
  column.accessor(({ causer }) => (causer ? `${causer.person.firstname} ${causer.person.lastname}` : 'System'), {
    id: 'causer',
    header: 'Akteur',
    enableColumnFilter: true,
    enableSorting: true,
    meta: { mobil: 'text', sortKey: 'causer_person_lastname', filter: { type: 'text', optional: true } },
  }),
]

/** Überschrift je Tag, z.B. „Heute, 10. Februar“ */
function dayTitle({ createdAt }: Activity): string {
  const date = dayjs(createdAt)
  const today = dayjs().startOf('day')
  if (date.isSame(today, 'day')) return date.format('[Heute], D. MMMM')
  if (date.isSame(today.subtract(1, 'day'), 'day')) return date.format('[Gestern], D. MMMM')
  return date.format(date.isSame(today, 'year') ? 'dddd, D. MMMM' : 'dddd, D. MMMM YYYY')
}

const letzte30Tage = [dayjs().subtract(30, 'day').startOf('day').toDate(), dayjs().endOf('day').toDate()]

const query: Query<Activity> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['activity', pagination, filter, orderBy],
    queryFn: () => apiClient.activity.list.query(toTableInput(pagination, filter, orderBy)),
    initialData,
    placeholderData: keepPreviousData,
  })
</script>

<template>
  <PageHeader
    title="Aktivität"
    description="Wer hat wann was geändert?"
  />

  <DataTable
    :query="query"
    :columns="columns"
    :initial-sort="[{ id: 'createdAt', desc: true }]"
    :initial-filters="[{ id: 'createdAt', value: letzte30Tage }]"
    :group-by="dayTitle"
    @click="onClick"
  />
</template>
