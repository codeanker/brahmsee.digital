<script setup lang="ts">
import { formatCent } from '@codeanker/helpers'
import { PaperAirplaneIcon } from '@heroicons/vue/24/outline'
import { createColumnHelper } from '@tanstack/vue-table'
import { computed, h, toRef, type Ref } from 'vue'

import { apiClient } from '@/api'
import Auswahl from '@/components/BasicInputs/Auswahl.vue'
import { freigabeStaende } from '@/components/Reisekosten/staende'
import DataTable from '@/components/Table/DataTable.vue'
import { lokaleQuery } from '@/components/Table/lokaleQuery'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import KleinerSchalter from '@/components/BasicInputs/KleinerSchalter.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useFilterInAdresse } from '@/composables/useFilterInAdresse'
import { useSpeichern } from '@/composables/useSpeichern'
import { sendeErgebnis } from './reisekostenText'
import type { Freigaben } from './useFinanzen'

type Mitglied = Freigaben['crew'][number]
const props = defineProps<{ freigaben: Freigaben; laedt: Ref<boolean>; refetch: () => unknown; geoeffnet?: string }>()
const emit = defineEmits<{ formular: [anmeldungId: string] }>()
const freigaben = toRef(props, 'freigaben')

const name = ({ person }: Mitglied) => `${person.firstname} ${person.lastname}`
const ohneFormular = computed(() => freigaben.value.crew.filter(({ stand }) => stand === 'OHNE_FORMULAR'))
const namen = computed(() => {
  const alle = ohneFormular.value.map(name)
  return alle.length > 6 ? `${alle.slice(0, 5).join(', ')} und ${alle.length - 5} weitere` : alle.join(', ')
})

const laedtNeu = [['finanzen']]
const { mutate: erlaube, isPending: aendert } = useSpeichern(
  (daten: { anmeldungId: string; erlaubt?: boolean; material?: boolean }) => {
    const { anmeldungId, ...rest } = daten
    return apiClient.reisekosten.erlauben.mutate({ anmeldungIds: [anmeldungId], ...rest })
  },
  { laedt: laedtNeu, fehler: 'Die Freigabe konnte nicht gespeichert werden.' }
)
const { mutate: sende, isPending: sendet } = useSpeichern(
  () =>
    apiClient.reisekosten.formularSenden.mutate({
      veranstaltungId: freigaben.value.veranstaltungId,
      anmeldungIds: ohneFormular.value.map(({ anmeldungId }) => anmeldungId),
    }),
  { laedt: laedtNeu, erfolg: sendeErgebnis, fehler: 'Die Formulare konnten nicht verschickt werden.' }
)

const filter = useFilterInAdresse({ person: 'text', freigabe: 'text', satz: 'text', aufgabe: 'liste', stand: 'liste' })
const saetze = computed(() => [
  { wert: 'staffel', text: 'Staffel' },
  { wert: 'material', text: `Material, ${formatCent(freigaben.value.materialJeKm)} je km` },
])
const leer = () => h('span', { class: 'text-slate-500 dark:text-gray-400' }, '–')
const aufgaben = computed(() => Array.from(new Set(freigaben.value.crew.flatMap(({ aufgabe }) => aufgabe ?? []))).sort())

const column = createColumnHelper<Mitglied>()
const columns = [
  column.display({
    id: 'foto',
    size: 66,
    header: 'Foto',
    cell: ({ row: { original } }) =>
      h(UserLogo, { ...original.person, personId: original.person.id, cssClasses: 'size-9 max-md:size-[42px]' }),
    meta: { class: { body: 'py-2' } },
  }),
  column.accessor(name, {
    id: 'person',
    header: 'Person',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ row: { original }, getValue }) =>
      h('span', { class: original.freigabe?.erlaubt ? 'font-medium text-primary-700 underline dark:text-primary-400' : '' }, getValue()),
    meta: { mobil: 'titel', filter: { type: 'text', label: 'Crewmitglied' } },
  }),
  column.accessor('aufgabe', {
    header: 'Aufgabe',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ getValue }) => getValue() ?? leer(),
    meta: {
      mobil: 'text',
      filter: { type: 'multi-select', order: 3, options: async () => aufgaben.value.map((value) => ({ value, label: value })) },
    },
  }),
  column.accessor(({ freigabe }) => freigabe?.erlaubt ?? false, {
    id: 'freigabe',
    header: 'Darf abrechnen',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ row: { original }, getValue }) =>
      h(KleinerSchalter, {
        modelValue: getValue(),
        label: `${name(original)} darf abrechnen`,
        disabled: !freigaben.value.bearbeitbar || aendert.value,
        'onUpdate:modelValue': (erlaubt: boolean) => erlaube({ anmeldungId: original.anmeldungId, erlaubt }),
      }),
    meta: {
      mobil: false,
      class: { header: 'w-28' },
      filter: {
        type: 'select',
        label: 'Freigabe',
        order: 1,
        options: [
          { value: 'ja', label: 'Freigegeben' },
          { value: 'nein', label: 'Nicht freigegeben' },
        ],
      },
    },
  }),
  column.display({
    id: 'satz',
    header: 'Satz',
    enableColumnFilter: true,
    cell: ({ row: { original } }) =>
      original.freigabe?.erlaubt
        ? h('div', { class: 'w-[206px]', onClick: (event: Event) => event.stopPropagation() }, [
            h(Auswahl, {
              wert: original.freigabe.material ? 'material' : 'staffel',
              label: `Satz für ${name(original)}`,
              optionen: saetze.value,
              disabled: !freigaben.value.bearbeitbar || aendert.value,
              onWaehlen: (wert: string) => erlaube({ anmeldungId: original.anmeldungId, material: wert === 'material' }),
            }),
          ])
        : leer(),
    meta: {
      mobil: false,
      filter: {
        type: 'select',
        order: 2,
        options: [
          { value: 'staffel', label: 'Staffel' },
          { value: 'material', label: 'Material' },
        ],
      },
    },
  }),
  column.accessor(({ freigabe }) => (freigabe?.material ? freigabe.transportiert : null), {
    id: 'transportiert',
    header: 'Transportiert',
    cell: ({ getValue }) => getValue() ?? leer(),
    meta: { mobil: false },
  }),
  column.accessor('stand', {
    header: 'Stand',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ getValue }) =>
      getValue() === 'NICHT_FREIGEGEBEN'
        ? h('span', { class: 'text-slate-600 dark:text-gray-400' }, freigabeStaende.NICHT_FREIGEGEBEN.text)
        : h(Badge, freigabeStaende[getValue()]),
    meta: {
      mobil: 'ende',
      filter: { type: 'multi-select', order: 4, optional: true, options: Object.entries(freigabeStaende).map(([value, { text }]) => ({ value, label: text })) },
    },
  }),
  column.display({
    id: 'formular',
    header: '',
    cell: ({ row: { original } }) =>
      original.freigabe?.erlaubt && freigaben.value.bearbeitbar
        ? h(Button, { color: 'outline', onClick: () => emit('formular', original.anmeldungId) }, () => 'Formular')
        : null,
    meta: { mobil: false, class: { body: 'text-right' } },
  }),
]
const lokal = lokaleQuery<Mitglied>(
  { zeilen: computed(() => freigaben.value.crew), isFetching: props.laedt, refetch: props.refetch },
  {
    sortierung: {
      person: ({ person }) => `${person.lastname} ${person.firstname}`,
      aufgabe: ({ aufgabe }) => aufgabe ?? '',
      freigabe: ({ freigabe }) => Number(freigabe?.erlaubt ?? false),
      stand: ({ stand }) => freigabeStaende[stand].text,
    },
    filter: {
      person: (mitglied, wert: string) => name(mitglied).toLowerCase().includes(wert.trim().toLowerCase()),
      freigabe: ({ freigabe }, wert: string) => (wert === 'ja') === (freigabe?.erlaubt ?? false),
      satz: ({ freigabe }, wert: string) => !!freigabe?.erlaubt && freigabe.material === (wert === 'material'),
      aufgabe: ({ aufgabe }, wert: string[]) => aufgabe !== null && wert.includes(aufgabe),
      stand: ({ stand }, wert: string[]) => wert.includes(stand),
    },
  }
)
</script>

<template>
  <div>
    <Hinweis
      v-if="ohneFormular.length > 0"
      art="warnung"
      class="mb-5"
    >
      <span class="flex flex-wrap items-center justify-between gap-3">
        <span class="min-w-0">
          <strong class="font-semibold">{{
            ohneFormular.length === 1
              ? '1 Person ist freigegeben, hat aber noch kein Formular:'
              : `${ohneFormular.length} Personen sind freigegeben, haben aber noch kein Formular:`
          }}</strong>
          {{ namen }}.
        </span>
        <Button
          v-if="freigaben.bearbeitbar"
          color="outline"
          class="flex items-center"
          :disabled="sendet"
          @click="sende()"
        >
          <PaperAirplaneIcon class="size-5" />
          <span>{{ ohneFormular.length === 1 ? 'Formular senden' : 'Formulare senden' }}</span>
        </Button>
      </span>
    </Hinweis>
    <DataTable
      v-model:filters="filter"
      storage-key="reisekosten-freigaben"
      :query="lokal"
      :columns="columns"
      :initial-pagination="{ pageIndex: 0, pageSize: 25 }"
      :einheit="['Crewmitglied', 'Crewmitglieder']"
      :nur-lesen="!freigaben.bearbeitbar"
      :is-active="({ anmeldungId }) => anmeldungId === geoeffnet"
      @click="({ anmeldungId }) => emit('formular', anmeldungId)"
    />
  </div>
</template>
