<script setup lang="ts">
import { PlusIcon, PrinterIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import DataTable, { type Query } from '@/components/Table/DataTable.vue'
import initialData from '@/components/Table/initialData'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import CopyField from '@/components/UIComponents/CopyField.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import type { RouterInput } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import ProgrammpunktFormular, { type Programmpunkt } from '../Program/ProgrammpunktFormular.vue'

const { setTitle } = useRouteTitle()
setTitle('Programm')

const queryClient = useQueryClient()
const { veranstaltung, veranstaltungId } = useAktiveVeranstaltung()
/** Das Programm schreibt der Landesverband, Gliederungen lesen es */
const kannBearbeiten = computed(() => loggedInAccount.value?.role === 'ADMIN')

const programm = useQuery({
  queryKey: ['program', veranstaltungId],
  queryFn: () => apiClient.program.list.query({ veranstaltungId: veranstaltungId.value! }),
  enabled: computed(() => !!veranstaltungId.value),
})

const tagVon = (date: Date) => dayjs(date).format('YYYY-MM-DD')
const tagName = (date: Date | string) => dayjs(date).format('dddd, D. MMMM')

const tage = computed(() => {
  if (!veranstaltung.value) return []
  const { beginn, ende } = veranstaltung.value
  const anzahl = dayjs(tagVon(ende)).diff(tagVon(beginn), 'day') + 1
  return Array.from({ length: Math.max(anzahl, 1) }, (_, i) => dayjs(tagVon(beginn)).add(i, 'day').format('YYYY-MM-DD'))
})

const auswahl = async (wert: (punkt: Programmpunkt) => string, label = (value: string) => value) => {
  const punkte = programm.data.value ?? (await programm.refetch()).data ?? []
  return [...new Set(punkte.map(wert))].sort((a, b) => a.localeCompare(b, 'de')).map((value) => ({ value, label: label(value) }))
}

const tageszeiten = [
  { value: 'vormittag', label: 'Vormittag, bis 12 Uhr' },
  { value: 'nachmittag', label: 'Nachmittag, 12 bis 18 Uhr' },
  { value: 'abend', label: 'Abend, ab 18 Uhr' },
]
function tageszeit({ startingAt }: Programmpunkt) {
  const stunde = dayjs(startingAt).hour()
  if (stunde < 12) return 'vormittag'
  return stunde < 18 ? 'nachmittag' : 'abend'
}

const column = createColumnHelper<Programmpunkt>()
const columns = [
  column.accessor(({ startingAt }) => dayjs(startingAt).format('HH:mm'), {
    id: 'beginn',
    header: 'Beginn',
    size: 90,
    enableColumnFilter: true,
    meta: {
      mobil: 'text',
      filter: {
        type: 'multi-select',
        label: 'Tag',
        order: 1,
        options: () => auswahl(({ startingAt }) => tagVon(startingAt), tagName),
      },
    },
  }),
  column.accessor(({ endingAt }) => dayjs(endingAt).format('HH:mm'), {
    id: 'ende',
    header: 'Ende',
    size: 90,
    enableColumnFilter: true,
    meta: { mobil: false, filter: { type: 'multi-select', label: 'Tageszeit', order: 4, optional: true, options: tageszeiten } },
  }),
  column.accessor('name', {
    header: 'Programmpunkt',
    enableColumnFilter: true,
    meta: { mobil: 'titel', filter: { type: 'text', label: 'Programm' } },
  }),
  column.accessor('location', {
    header: 'Ort',
    enableColumnFilter: true,
    meta: { mobil: 'text', filter: { type: 'multi-select', order: 2, options: () => auswahl(({ location }) => location) } },
  }),
  column.accessor('responsible', {
    header: 'Verantwortlich',
    enableColumnFilter: true,
    meta: { mobil: 'text', filter: { type: 'multi-select', order: 3, options: () => auswahl(({ responsible }) => responsible) } },
  }),
]

// Ein Programm hat höchstens ein paar Dutzend Punkte. Gefiltert wird deshalb im Browser.
const query: Query<Programmpunkt> = (_, filter) =>
  useQuery({
    queryKey: ['program', veranstaltungId, 'gefiltert', filter, programm.dataUpdatedAt],
    queryFn: async () => {
      const punkte = programm.data.value ?? (await programm.refetch()).data ?? []
      const wert = (id: string) => filter.value.find((f) => f.id === id)?.value
      const enthaelt = (id: string, value: string) => {
        const gewaehlt = wert(id) as string[] | undefined
        return gewaehlt === undefined || gewaehlt.includes(value)
      }
      const suche = ((wert('name') as string | undefined) ?? '').trim().toLowerCase()
      const data = punkte.filter(
        (punkt) =>
          punkt.name.toLowerCase().includes(suche) &&
          enthaelt('beginn', tagVon(punkt.startingAt)) &&
          enthaelt('ende', tageszeit(punkt)) &&
          enthaelt('location', punkt.location) &&
          enthaelt('responsible', punkt.responsible)
      )
      return { ...initialData, data, total: data.length, pagination: { ...initialData.pagination, pages: 1 } }
    },
    initialData,
    enabled: computed(() => !!veranstaltungId.value),
    placeholderData: (previous) => previous,
  })

const offen = ref<{ key: string; punkt?: Programmpunkt }>()
function oeffnen(punkt?: Programmpunkt) {
  if (kannBearbeiten.value) offen.value = { key: punkt?.id ?? crypto.randomUUID(), punkt }
}

const reload = () => queryClient.invalidateQueries({ queryKey: ['program'] })

const { mutate: speichern, isPending } = useMutation({
  mutationFn: (data: RouterInput['program']['create']['data']) =>
    offen.value?.punkt
      ? apiClient.program.edit.mutate({ programId: offen.value.punkt.id, data })
      : apiClient.program.create.mutate({ veranstaltungId: veranstaltungId.value!, data }),
  onSuccess: async () => {
    offen.value = undefined
    await reload()
    toast.success('Programmpunkt gespeichert')
  },
  onError: (error) => toast.error(errorMessage(error, 'Der Programmpunkt konnte nicht gespeichert werden.')),
})

const loeschenOffen = ref(false)
const { mutate: loeschen } = useMutation({
  mutationFn: (programId: string) => apiClient.program.delete.mutate({ programId }),
  onSuccess: async () => {
    offen.value = undefined
    await reload()
    toast.success('Programmpunkt gelöscht')
  },
  onError: () => toast.error('Der Programmpunkt konnte nicht gelöscht werden.'),
})

const publicLink = computed(() => {
  const { hostname, publicReadToken } = veranstaltung.value ?? {}
  return hostname && publicReadToken ? `https://${hostname.hostname}/veranstaltung/${publicReadToken}` : undefined
})

const drucken = () => window.print()
</script>

<template>
  <PageHeader
    title="Programm"
    description="Teilnehmende sehen das Programm in ihrem Konto."
  >
    <Button
      color="secondary"
      class="flex items-center print:hidden"
      @click="drucken"
    >
      <PrinterIcon class="size-5" />
      <span>Drucken</span>
    </Button>
    <Button
      v-if="kannBearbeiten"
      class="flex items-center print:hidden"
      @click="oeffnen()"
    >
      <PlusIcon class="size-5" />
      <span>Programmpunkt anlegen</span>
    </Button>
  </PageHeader>

  <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px] print:block">
    <div class="min-w-0">
      <DataTable
        :query="query"
        :columns="columns"
        :group-by="({ startingAt }) => tagName(startingAt)"
        :is-active="({ id }) => id === offen?.punkt?.id"
        :initial-pagination="{ pageIndex: 0, pageSize: 1000 }"
        hide-pagination
        :nur-lesen="!kannBearbeiten"
        @click="oeffnen"
      />
    </div>
    <div
      class="flex min-w-0 flex-col gap-5 print:hidden"
      :class="{ 'max-xl:order-first': offen }"
    >
      <section
        v-if="offen && veranstaltung"
        class="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
        aria-labelledby="programmpunkt-titel"
      >
        <div class="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
          <h2
            id="programmpunkt-titel"
            class="mb-0 text-base font-semibold"
          >
            {{ offen.punkt ? 'Programmpunkt bearbeiten' : 'Neuer Programmpunkt' }}
          </h2>
          <button
            type="button"
            class="rounded-lg border border-gray-200 p-2 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
            aria-label="Schließen"
            @click="offen = undefined"
          >
            <XMarkIcon class="size-4" />
          </button>
        </div>
        <ProgrammpunktFormular
          :key="offen.key"
          :punkt="offen.punkt"
          :tage="tage"
          :saving="isPending"
          @save="speichern"
          @remove="loeschenOffen = true"
        />
      </section>
      <Card
        v-if="publicLink"
        title="Programm teilen"
        description="Diesen Link können auch Personen ohne Konto öffnen."
      >
        <CopyField
          label="Link zum Programm"
          :url="publicLink"
        />
      </Card>
    </div>
  </div>

  <ConfirmDialog
    v-model:open="loeschenOffen"
    :title="`${offen?.punkt?.name ?? 'Programmpunkt'} löschen?`"
    description="Der Programmpunkt verschwindet auch aus dem öffentlichen Programm."
    action="Löschen"
    @confirm="offen?.punkt && loeschen(offen.punkt.id)"
  />
</template>
