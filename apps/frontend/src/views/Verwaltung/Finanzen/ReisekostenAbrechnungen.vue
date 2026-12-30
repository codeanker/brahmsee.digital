<script setup lang="ts">
import { formatCent, formatDate } from '@codeanker/helpers'
import { createColumnHelper } from '@tanstack/vue-table'
import { computed, h, toRef, type Ref } from 'vue'
import { useRouter } from 'vue-router'

import { abrechnungStaende } from '@/components/Reisekosten/staende'
import DataTable from '@/components/Table/DataTable.vue'
import { lokaleQuery } from '@/components/Table/lokaleQuery'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useFilterInAdresse } from '@/composables/useFilterInAdresse'
import { mehrzahl } from '@/helpers/mehrzahl'
import { useFinanzrechte, type Reisekosten } from './useFinanzen'

type Abrechnung = Reisekosten['abrechnungen'][number]
const props = defineProps<{ reisekosten: Reisekosten; laedt: Ref<boolean>; refetch: () => unknown }>()

const router = useRouter()
const { veranstaltungId, freigebbar } = useFinanzrechte()
const reisekosten = toRef(props, 'reisekosten')

const summe = (liste: Abrechnung[]) => liste.reduce((n, { betrag }) => n + betrag, 0)
const zahlen = computed(() => {
  const { abrechnungen, geplant } = reisekosten.value
  const offen = abrechnungen.filter(({ stand }) => stand === 'EINGEREICHT')
  const frei = abrechnungen.filter(({ stand }) => stand === 'FREIGEGEBEN')
  const erstattet = abrechnungen.filter(({ stand }) => stand === 'ERSTATTET')
  const uebrig = geplant - summe([...offen, ...frei, ...erstattet])
  const anzahl = (liste: Abrechnung[]) => mehrzahl(liste.length, 'Abrechnung', 'Abrechnungen')
  return [
    { text: `zu prüfen, ${anzahl(offen)}`, wert: formatCent(summe(offen)), farbe: offen.length > 0 ? ('offen' as const) : undefined },
    ...(frei.length > 0 ? [{ text: `noch auszuzahlen, ${anzahl(frei)}`, wert: formatCent(summe(frei)) }] : []),
    { text: `erstattet, ${anzahl(erstattet)}`, wert: formatCent(summe(erstattet)), farbe: 'gut' as const },
    { text: 'geplant', wert: formatCent(geplant, { ganz: true }) },
    uebrig < 0
      ? { text: 'mehr als geplant', wert: formatCent(-uebrig), farbe: 'schlecht' as const }
      : { text: 'noch frei', wert: formatCent(uebrig) },
  ]
})

const name = ({ person }: Abrechnung) => `${person.firstname} ${person.lastname}`
const saetze = { STAFFEL: 'Staffel', MATERIAL: 'Material', BELEG: 'Laut Beleg' }
const satz = ({ art, material }: Abrechnung) => (art === 'BAHN' ? 'BELEG' : material ? 'MATERIAL' : 'STAFFEL')
const zweizeilig = (oben: string, unten: string) => [
  h('span', { class: 'block' }, oben),
  unten && h('span', { class: 'block text-sm text-slate-600 dark:text-gray-400' }, unten),
]
const filter = useFilterInAdresse({ person: 'text', stand: 'liste', satz: 'liste' })

const column = createColumnHelper<Abrechnung>()
const rechts = { header: 'text-right', body: 'text-right tabular-nums whitespace-nowrap' }
const columns = [
  column.display({
    id: 'foto',
    size: 66,
    header: 'Foto',
    cell: ({ row: { original } }) =>
      h(UserLogo, { ...original.person, personId: original.person.id, cssClasses: 'size-9 max-md:size-[42px]' }),
    meta: { class: { body: 'py-2.5' } },
  }),
  column.accessor(name, {
    id: 'person',
    header: 'Person',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ row: { original }, getValue }) => [
      h('span', { class: 'font-medium text-primary-700 underline dark:text-primary-400' }, getValue()),
      original.eingereichtAm &&
        h(
          'span',
          { class: 'block whitespace-nowrap text-sm font-normal text-slate-600 dark:text-gray-400' },
          `eingereicht am ${formatDate(original.eingereichtAm)}`
        ),
    ],
    meta: { mobil: 'titel', filter: { type: 'text', label: 'Person oder Strecke' } },
  }),
  column.accessor('strecke', {
    header: 'Strecke',
    enableSorting: true,
    cell: ({ row: { original } }) => zweizeilig(original.strecke, mehrzahl(original.fahrten, 'Fahrt', 'Fahrten')),
    meta: { mobil: false },
  }),
  column.accessor((zeile) => saetze[satz(zeile)], {
    id: 'satz',
    header: 'Satz',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ row: { original }, getValue }) => zweizeilig(getValue(), satz(original) === 'MATERIAL' ? (original.transportiert ?? '') : ''),
    meta: {
      mobil: false,
      filter: { type: 'multi-select', order: 2, options: Object.entries(saetze).map(([value, label]) => ({ value, label })) },
    },
  }),
  column.accessor('km', {
    header: 'Kilometer',
    enableSorting: true,
    cell: ({ getValue }) => (getValue() === null ? '–' : `${getValue()} km`),
    meta: { mobil: false, class: rechts },
  }),
  column.accessor('betrag', {
    header: 'Betrag',
    enableSorting: true,
    cell: ({ getValue }) => h('span', { class: 'font-medium' }, formatCent(getValue())),
    meta: { mobil: false, class: rechts },
  }),
  column.display({
    id: 'mobil',
    header: 'Angaben',
    cell: ({ row: { original } }) => [original.strecke, original.km !== null && `${original.km} km`, formatCent(original.betrag)].filter(Boolean).join(', '),
    meta: { hidden: true, mobil: 'text' },
  }),
  column.accessor('stand', {
    header: 'Stand',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ getValue }) => h(Badge, abrechnungStaende[getValue()]),
    meta: {
      mobil: 'ende',
      filter: {
        type: 'multi-select',
        order: 1,
        options: Object.entries(abrechnungStaende)
          .filter(([value]) => value !== 'ENTWURF')
          .map(([value, { text }]) => ({ value, label: text })),
      },
    },
  }),
  column.display({
    id: 'oeffnen',
    header: '',
    cell: ({ row: { original } }) => {
      const prueft = original.stand === 'EINGEREICHT' && freigebbar.value
      return h(Button, { color: prueft ? 'primary' : 'outline', onClick: () => oeffnen(original) }, () => (prueft ? 'Prüfen' : 'Ansehen'))
    },
    meta: { mobil: false, class: { body: 'text-right' } },
  }),
]
const lokal = lokaleQuery<Abrechnung>(
  // Was noch zu prüfen ist, steht oben
  {
    zeilen: computed(() =>
      [...reisekosten.value.abrechnungen].sort((a, b) => Number(b.stand === 'EINGEREICHT') - Number(a.stand === 'EINGEREICHT'))
    ),
    isFetching: props.laedt,
    refetch: props.refetch,
  },
  {
    sortierung: {
      person: ({ person }) => `${person.lastname} ${person.firstname}`,
      strecke: ({ strecke }) => strecke,
      satz: (zeile) => saetze[satz(zeile)],
      km: ({ km }) => km ?? -1,
      betrag: ({ betrag }) => betrag,
      stand: ({ stand }) => abrechnungStaende[stand].text,
    },
    filter: {
      person: (zeile, wert: string) => `${name(zeile)} ${zeile.strecke}`.toLowerCase().includes(wert.trim().toLowerCase()),
      satz: (zeile, wert: string[]) => wert.includes(satz(zeile)),
      stand: ({ stand }, wert: string[]) => wert.includes(stand),
    },
  }
)
const oeffnen = ({ id }: Abrechnung) =>
  router.push({ name: 'Reisekosten prüfen', params: { veranstaltungId: veranstaltungId.value, reisekostenId: id } })
</script>

<template>
  <div>
    <Kennzahlen :zahlen="zahlen" />
    <DataTable
      v-model:filters="filter"
      storage-key="reisekosten"
      :query="lokal"
      :columns="columns"
      :initial-pagination="{ pageIndex: 0, pageSize: 25 }"
      :einheit="['Abrechnung', 'Abrechnungen']"
      @click="oeffnen"
    />
  </div>
</template>
