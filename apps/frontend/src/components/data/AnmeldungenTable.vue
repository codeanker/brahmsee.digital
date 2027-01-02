<script setup lang="ts">
import { CheckIcon, EnvelopeIcon } from '@heroicons/vue/24/outline'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { createColumnHelper, type ColumnFiltersState } from '@tanstack/vue-table'
import { computed, h, ref, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import AnmeldungStatusSelect from '@/components/AnmeldungStatusSelect.vue'
import initialData from '@/components/Table/initialData'
import { anmeldungRoute, type AnmeldungScope } from '@/composables/useAnmeldung'
import { useAnmeldungenCount } from '@/composables/useAnmeldungenCount'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useNachrichtSenden } from '@/composables/useNachrichtSenden'
import { formatAge } from '@/helpers/formatAge'
import AblehnenDialog from '@/views/Anmeldungen/AblehnenDialog.vue'
import { getAnmeldungStatusColor } from '@/helpers/getAnmeldungStatusColors'
import { AnmeldungStatusMapping, EssgewohnheitMapping, type AnmeldungStatus, type RouterOutput } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import DataTable, { type Query } from '../Table/DataTable.vue'
import { mappingOptions, toOption, vorhandenOptions } from '../Table/filterOptions'
import { toTableInput } from '../Table/tableInput'
import Badge from '../UIComponents/Badge.vue'
import Button from '../UIComponents/Button.vue'
import UserLogo from '../UIComponents/UserLogo.vue'

const props = defineProps<{
  filter: AnmeldungScope
  showStats?: boolean
  initialFilters?: ColumnFiltersState
}>()

/** Eine Ausschreibung gehört zu einer Gliederung, die Spalte wäre überall gleich */
const inAusschreibung = props.filter.type === 'unterveranstaltung'

const router = useRouter()
const queryClient = useQueryClient()
const { data: counts, refetch: refetchCounts } = useAnmeldungenCount(() => props.filter)
const dataTable = useTemplateRef('data-table')

const { darfHier, veranstaltung } = useAktiveVeranstaltung()
const kannEntscheiden = computed(() => darfHier('anmeldungen.entscheiden'))
const ohneFoto = computed(() => !veranstaltung.value?.fotoAbfragen)
const { darfSchreiben, nachrichtSenden } = useNachrichtSenden()

// Zählung und Liste liegen beide unter Schlüsseln, die mit „anmeldung“ beginnen
function refresh() {
  return Promise.all([queryClient.invalidateQueries({ queryKey: ['anmeldung'] }), refetchCounts()])
}

const alleStatus: AnmeldungStatus[] = ['OFFEN', 'BESTAETIGT', 'STORNIERT', 'ABGELEHNT']
const stats = computed(() => alleStatus.map((name) => ({ name, value: counts.value?.[name] ?? 0 })))

const statusFilter = computed(() => (dataTable.value?.table.getColumn('status')?.getFilterValue() ?? []) as string[])
const nurStatus = (status: AnmeldungStatus) => statusFilter.value.length === 1 && statusFilter.value[0] === status

function toggleStatusFilter(status: AnmeldungStatus) {
  dataTable.value?.table.getColumn('status')?.setFilterValue(nurStatus(status) ? undefined : [status])
}

type Anmeldung = RouterOutput['anmeldung']['list']['data'][number]

const filterOptions = apiClient.anmeldung.filterOptions.query({ filter: props.filter })

const column = createColumnHelper<Anmeldung>()
const columns = [
  column.accessor('person.photoId', {
    id: 'foto',
    size: 10,
    header: 'Foto',
    enableColumnFilter: true,
    cell({ row: { original } }) {
      return h(UserLogo, {
        firstname: original.person.firstname,
        lastname: original.person.lastname,
        photoId: original.person.photoId,
        personId: original.person.id,
        cssClasses: 'size-10 max-md:size-[42px]',
      })
    },
    meta: {
      hidden: ohneFoto,
      mobil: computed(() => (ohneFoto.value ? false : 'bild')),
      filter: { type: 'select', order: 1, options: vorhandenOptions },
    },
  }),
  column.accessor(({ person }) => `${person.firstname} ${person.lastname}`, {
    id: 'person',
    header: 'Person',
    enableColumnFilter: true,
    enableSorting: true,
    meta: { sortKey: 'person_lastname', filter: { type: 'text', label: 'Name' } },
  }),
  column.accessor('person.birthday', {
    id: 'alter',
    header: 'Alter',
    enableColumnFilter: true,
    enableSorting: true,
    invertSorting: true,
    cell: ({ getValue }) => formatAge(getValue()),
    meta: { mobil: 'text', sortKey: 'person_birthday', filter: { type: 'number-range', order: 2, optional: !inAusschreibung } },
  }),
  column.accessor('createdAt', {
    header: 'Anmeldedatum',
    enableColumnFilter: true,
    enableSorting: true,
    cell: ({ getValue }) => dayjs(getValue()).format('dd, DD.MM.YYYY, HH:mm'),
    meta: { mobil: false, filter: { type: 'date-range', optional: true } },
  }),
  column.accessor('person.gliederung.name', {
    id: 'gliederung',
    header: 'Gliederung',
    enableColumnFilter: true,
    enableSorting: true,
    meta: {
      hidden: inAusschreibung,
      mobil: inAusschreibung ? false : 'text',
      sortKey: 'person_gliederung_name',
      filter: { type: 'multi-select', options: async () => (await filterOptions).gliederungen.map(toOption) },
    },
  }),
  column.accessor('unterveranstaltung.gliederung.name', {
    id: 'ausschreibung',
    header: 'Ausschreibung',
    enableColumnFilter: true,
    meta: {
      hidden: inAusschreibung,
      optional: true,
      mobil: false,
      filter: {
        type: 'multi-select',
        optional: true,
        options: async () => (await filterOptions).ausschreibungen.map(toOption),
      },
    },
  }),
  column.accessor('person.email', { id: 'email', header: 'E-Mail', meta: { optional: true, mobil: false } }),
  column.accessor('person.telefon', { id: 'telefon', header: 'Telefon', meta: { optional: true, mobil: false } }),
  column.accessor('person.essgewohnheit', {
    id: 'essgewohnheit',
    header: 'Essgewohnheit',
    enableColumnFilter: true,
    cell({ getValue }) {
      const value = getValue()
      return value ? EssgewohnheitMapping[value].human : '-'
    },
    meta: {
      optional: true,
      mobil: false,
      filter: { type: 'multi-select', optional: true, options: mappingOptions(EssgewohnheitMapping) },
    },
  }),
  column.accessor('status', {
    header: 'Status',
    size: 180,
    enableColumnFilter: true,
    enableSorting: true,
    cell({ row: { original } }) {
      // Ein Klick auf die Auswahl soll nicht auch die Anmeldung öffnen
      return h('div', { onClick: (event: Event) => event.stopPropagation() }, [
        h(AnmeldungStatusSelect, {
          id: original.id,
          status: original.status,
          darfEntscheiden: kannEntscheiden.value,
          meldeschluss: original.unterveranstaltung.veranstaltung.meldeschluss,
          onChanged: refresh,
        }),
      ])
    },
    meta: {
      mobil: false,
      filter: {
        type: 'multi-select',
        order: -1,
        options: async () => {
          const zahlen = await apiClient.anmeldung.count.query({ filter: props.filter })
          return alleStatus.map((value) => ({
            value,
            label: AnmeldungStatusMapping[value].human,
            count: zahlen[value],
          }))
        },
      },
    },
  }),
  column.accessor(({ status }) => AnmeldungStatusMapping[status].human, {
    id: 'mobilStatus',
    header: 'Status',
    // Ist nur ein Status gewählt, steht er schon im Knopf über der Liste
    meta: { hidden: true, mobil: computed(() => (statusFilter.value.length === 1 ? false : 'text')) },
  }),
  column.display({
    id: 'mobilFoto',
    header: 'Foto',
    cell: ({ row: { original } }) =>
      original.person.photoId ? null : h(Badge, { text: 'Foto fehlt', color: 'danger' }),
    meta: { hidden: true, mobil: computed(() => (ohneFoto.value ? false : 'ende')) },
  }),
]

// Ein alter Link kann noch nach dem Foto filtern
watch(
  [dataTable, () => veranstaltung.value?.fotoAbfragen],
  ([tabelle, fotoAbfragen]) => {
    const spalte = tabelle?.table.getColumn('foto')
    if (fotoAbfragen === false && spalte?.getIsFiltered()) spalte.setFilterValue(undefined)
  },
  { immediate: true }
)

const query: Query<Anmeldung> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['anmeldung', 'list', computed(() => props.filter), pagination, filter, orderBy],
    queryFn: () => {
      const input = toTableInput(pagination, filter, orderBy)
      return apiClient.anmeldung.list.query({ ...input, filter: { ...input.filter, scope: props.filter } })
    },
    initialData,
    placeholderData: keepPreviousData,
  })

type Entscheidung = { ids: string[]; status: 'BESTAETIGT' | 'ABGELEHNT'; begruendung?: string; clear: () => void }
/** Auswahl, die gerade abgelehnt werden soll */
const abzulehnen = ref<Pick<Entscheidung, 'ids' | 'clear'>>()
function ablehnen(begruendung?: string) {
  if (abzulehnen.value) entscheiden({ ...abzulehnen.value, status: 'ABGELEHNT', begruendung })
  abzulehnen.value = undefined
}
const { mutate: entscheiden, isPending } = useMutation({
  mutationFn: async ({ ids, status, begruendung }: Entscheidung) => {
    const { verwaltungAnnehmen, verwaltungAblehnen } = apiClient.anmeldung
    let fehler = 0
    // Nacheinander, damit auch bei vielen Anmeldungen jede E-Mail rausgeht
    for (const anmeldungId of ids) {
      const vorgang =
        status === 'BESTAETIGT'
          ? verwaltungAnnehmen.mutate({ anmeldungId })
          : verwaltungAblehnen.mutate({ anmeldungId, begruendung })
      await vorgang.catch(() => fehler++)
    }
    return fehler
  },
  onSuccess: (fehler, { ids, status, clear }) => {
    const text = AnmeldungStatusMapping[status].human
    if (fehler > 0) toast.error(`${fehler} von ${ids.length} Anmeldungen konnten nicht geändert werden.`)
    else toast.success(ids.length === 1 ? `1 Anmeldung: ${text}` : `${ids.length} Anmeldungen: ${text}`)
    clear()
  },
  onSettled: refresh,
})
</script>

<template>
  <div
    v-if="showStats"
    class="mb-4 flex gap-2 overflow-x-auto md:mb-6 md:grid md:grid-cols-2 md:gap-3 lg:grid-cols-4"
  >
    <button
      v-for="stat in stats"
      :key="stat.name"
      type="button"
      :aria-pressed="nurStatus(stat.name)"
      class="flex items-start gap-x-3 border text-left transition max-md:h-10 max-md:shrink-0 max-md:items-center max-md:rounded-full max-md:px-3.5 md:rounded-xl md:p-4"
      :class="
        nurStatus(stat.name)
          ? 'border-primary-700 bg-primary-50 max-md:bg-primary-100 max-md:text-primary-800 dark:bg-primary-950 dark:max-md:bg-primary-950 dark:max-md:text-primary-200'
          : 'border-gray-200 dark:border-gray-700 hover:border-primary-700'
      "
      @click="toggleStatusFilter(stat.name)"
    >
      <span
        class="w-3 h-3 mt-1.5 rounded-full shrink-0 max-md:hidden"
        :class="`bg-${getAnmeldungStatusColor(stat.name)}-600`"
      />
      <span class="max-md:flex max-md:gap-1 max-md:font-medium">
        <span class="block font-medium">{{ AnmeldungStatusMapping[stat.name].human }}</span>
        <span class="block md:text-2xl md:font-semibold md:tracking-tight">{{ stat.value }}</span>
      </span>
    </button>
    <button
      type="button"
      :aria-pressed="statusFilter.length === 0"
      class="h-10 shrink-0 rounded-full border px-3.5 font-medium transition md:hidden"
      :class="
        statusFilter.length === 0
          ? 'border-primary-700 bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-200'
          : 'border-gray-200 dark:border-gray-700'
      "
      @click="dataTable?.table.getColumn('status')?.setFilterValue(undefined)"
    >
      Alle {{ stats.reduce((summe, { value }) => summe + value, 0) }}
    </button>
  </div>
  <DataTable
    ref="data-table"
    :query="query"
    :columns="columns"
    :initial-filters="initialFilters"
    :initial-sort="[{ id: 'createdAt', desc: true }]"
    :select-id="kannEntscheiden || darfSchreiben ? ({ id }) => id : undefined"
    @click="({ id }) => router.push(anmeldungRoute(filter, id))"
  >
    <template #selection="{ ids, clear }">
      <Button
        v-if="kannEntscheiden"
        color="outline"
        :disabled="isPending"
        @click="abzulehnen = { ids, clear }"
        >Ablehnen</Button
      >
      <Button
        v-if="darfSchreiben"
        color="secondary"
        class="flex items-center"
        @click="nachrichtSenden(ids)"
      >
        <EnvelopeIcon class="size-5" />
        <span>Nachricht senden</span>
      </Button>
      <Button
        v-if="kannEntscheiden"
        class="flex items-center"
        :disabled="isPending"
        @click="entscheiden({ ids, status: 'BESTAETIGT', clear })"
      >
        <CheckIcon class="size-5" />
        <span>{{ ids.length }} bestätigen</span>
      </Button>
    </template>
  </DataTable>
  <AblehnenDialog
    v-if="abzulehnen"
    :title="abzulehnen.ids.length === 1 ? '1 Anmeldung ablehnen?' : `${abzulehnen.ids.length} Anmeldungen ablehnen?`"
    description="Jede abgelehnte Person bekommt darüber eine E-Mail."
    @ablehnen="ablehnen"
    @close="abzulehnen = undefined"
  />
</template>
