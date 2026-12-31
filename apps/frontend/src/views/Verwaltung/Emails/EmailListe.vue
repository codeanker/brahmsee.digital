<script setup lang="ts">
import { EllipsisHorizontalIcon } from '@heroicons/vue/24/outline'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { computed, h, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import DataTable, { type Query } from '@/components/Table/DataTable.vue'
import initialData from '@/components/Table/initialData'
import { toTableInput } from '@/components/Table/tableInput'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { standBadge, zeitpunkt } from './stand'
import { useBereich, type RundmailZeile } from './useEmails'

/** Alle geschriebenen E-Mails, für den Landesverband mit denen der Gliederungen */
const router = useRouter()
const { bereich, inGliederung, optionen, adresse, oeffnet } = useBereich()

const zuLoeschen = ref<RundmailZeile>()
// Der Dialog schließt, bevor er die Bestätigung meldet. Die gewählte E-Mail muss dann noch da sein.
const loeschenOffen = ref(false)
function frageVorLoeschen(zeile: RundmailZeile) {
  zuLoeschen.value = zeile
  loeschenOffen.value = true
}
const laedt = [['email']]
const { mutate: loeschen } = useSpeichern((id: string) => apiClient.email.entwurfRemove.mutate({ id }), {
  laedt,
  erfolg: 'E-Mail gelöscht',
  fehler: 'Die E-Mail konnte nicht gelöscht werden.',
})

function aktionen(zeile: RundmailZeile) {
  const eigene = zeile.gliederungId === (optionen.value?.gliederung?.id ?? null)
  const { schreiben, senden } = optionen.value?.darf ?? { schreiben: false, senden: false }
  const offen = zeile.stand === 'ENTWURF' || zeile.stand === 'GEPLANT'
  return [
    { name: zeile.stand === 'ENTWURF' && eigene && schreiben ? 'Weiterschreiben' : 'Ansehen', onSelect: () => router.push(oeffnet(zeile)) },
    ...(schreiben
      ? [{ name: 'Kopieren und neu schreiben', onSelect: () => router.push({ ...adresse('E-Mail schreiben'), query: { kopie: zeile.id } }) }]
      : []),
    ...(offen && eigene && schreiben && (zeile.stand === 'ENTWURF' || senden)
      ? [{ name: 'Löschen', danger: true, onSelect: () => frageVorLoeschen(zeile) }]
      : []),
  ]
}

const column = createColumnHelper<RundmailZeile>()
const rechts = { header: '[&>*]:justify-end', body: 'text-right tabular-nums' }
const klein = 'block text-sm text-slate-600 dark:text-gray-400'
const columns = [
  column.accessor('betreff', {
    id: 'betreff',
    header: 'Betreff',
    enableSorting: true,
    cell: ({ row: { original } }) => [
      h(
        RouterLink,
        { to: oeffnet(original), class: 'font-medium text-primary-700 underline dark:text-primary-400', onClick: (event: Event) => event.stopPropagation() },
        () => original.betreff || 'Ohne Betreff'
      ),
      h('span', { class: klein }, original.an),
    ],
  }),
  column.accessor('adressen', {
    header: 'Adressen',
    cell: ({ getValue }) => [getValue(), h('span', { class: 'md:hidden' }, getValue() === 1 ? ' Adresse' : ' Adressen')],
    meta: { class: rechts, mobil: 'text' },
  }),
  column.accessor('absender', {
    id: 'absender',
    header: 'Absender',
    enableColumnFilter: true,
    meta: {
      hidden: inGliederung,
      mobil: computed(() => (inGliederung.value ? false : 'text')),
      filter: {
        type: 'multi-select',
        order: 3,
        options: async () => [
          { value: 'landesverband', label: 'Landesverband' },
          ...(await apiClient.email.optionen.query({ bereich: bereich.value })).gliederungen.map(({ id, name }) => ({ value: id, label: name })),
        ],
      },
    },
  }),
  column.accessor(({ geschriebenVon }) => geschriebenVon ?? '–', {
    id: 'geschriebenVon',
    header: 'Geschrieben von',
    meta: { optional: !inGliederung.value, mobil: false },
  }),
  column.accessor('am', {
    id: 'gesendetAm',
    header: 'Versendet',
    enableSorting: true,
    cell: ({ getValue }) => {
      const am = getValue()
      return am ? zeitpunkt(am) : '–'
    },
    meta: { class: { body: 'whitespace-nowrap tabular-nums' }, mobil: 'text' },
  }),
  column.accessor('stand', {
    id: 'stand',
    header: 'Stand',
    enableColumnFilter: true,
    cell: ({ row: { original } }) => h(Badge, standBadge(original)),
    meta: {
      mobil: 'ende',
      filter: {
        type: 'multi-select',
        order: 1,
        options: [
          { value: 'ENTWURF', label: 'Entwurf' },
          { value: 'GEPLANT', label: 'Geplant' },
          { value: 'GESENDET', label: 'Gesendet' },
          { value: 'FEHLER', label: 'Nicht überall zugestellt' },
        ],
      },
    },
  }),
  column.display({
    id: 'gruppe',
    header: 'Empfangende',
    enableColumnFilter: true,
    enableHiding: false,
    meta: {
      optional: true,
      mobil: false,
      filter: {
        type: 'multi-select',
        order: 2,
        options: async () => [
          { value: 'TEILNEHMENDE', label: 'Teilnehmende' },
          { value: 'CREW', label: 'Crew' },
          ...(inGliederung.value ? [] : [{ value: 'GLIEDERUNGEN', label: 'Gliederungen' }]),
        ],
      },
    },
  }),
  column.display({
    id: 'search',
    header: 'Suche',
    enableColumnFilter: true,
    enableHiding: false,
    meta: { optional: true, mobil: false, filter: { type: 'text', label: 'Betreff' } },
  }),
  column.display({
    id: 'aktionen',
    size: 10,
    enableHiding: false,
    cell: ({ row: { original } }) =>
      h('div', { class: 'text-right', onClick: (event: Event) => event.stopPropagation() }, [
        h(ActionMenu, { items: aktionen(original) }, () =>
          h(
            'button',
            {
              type: 'button',
              class: 'rounded-md p-1 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 dark:hover:bg-gray-800',
              'aria-label': `Aktionen für ${original.betreff || 'E-Mail ohne Betreff'}`,
            },
            h(EllipsisHorizontalIcon, { class: 'size-5' })
          )
        ),
      ]),
    meta: { mobil: false },
  }),
]

const query: Query<RundmailZeile> = (pagination, filter, orderBy) =>
  useQuery({
    queryKey: ['email', 'table', bereich, pagination, filter, orderBy],
    queryFn: () => {
      const input = toTableInput(pagination, filter, orderBy)
      return apiClient.email.table.query({ ...input, filter: { ...input.filter, bereich: bereich.value } })
    },
    initialData,
    placeholderData: keepPreviousData,
    // Der Versand läuft im Hintergrund weiter
    refetchInterval: ({ state }) => (state.data?.data.some(({ stand }) => stand === 'WIRD_GESENDET') ? 5000 : false),
  })
</script>

<template>
  <div>
    <DataTable
      :query="query"
      :columns="columns"
      :einheit="['E-Mail', 'E-Mails']"
      @click="(zeile) => router.push(oeffnet(zeile))"
    />
    <ConfirmDialog
      v-model:open="loeschenOffen"
      title="E-Mail löschen?"
      :description="
        zuLoeschen?.stand === 'GEPLANT'
          ? `„${zuLoeschen.betreff}“ wird dann nicht versendet.`
          : `Der Entwurf „${zuLoeschen?.betreff || 'Ohne Betreff'}“ ist danach weg.`
      "
      action="Löschen"
      @confirm="zuLoeschen && loeschen(zuLoeschen.id)"
    />
  </div>
</template>
