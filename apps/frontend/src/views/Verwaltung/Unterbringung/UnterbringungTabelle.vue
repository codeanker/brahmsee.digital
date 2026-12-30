<script setup lang="ts">
import { createColumnHelper } from '@tanstack/vue-table'
import { computed, h, ref } from 'vue'

import { apiClient } from '@/api'
import Auswahl from '@/components/BasicInputs/Auswahl.vue'
import ZahlFeld from '@/components/BasicInputs/ZahlFeld.vue'
import DataTable from '@/components/Table/DataTable.vue'
import { lokaleQuery } from '@/components/Table/lokaleQuery'
import { useSpeichern } from '@/composables/useSpeichern'
import { aufzaehlung } from '@/helpers/aufzaehlung'
import type { RouterInput } from '@codeanker/api'
import RaumSheet from './RaumSheet.vue'
import {
  addiere,
  belegt,
  frei,
  offen,
  personen,
  stand,
  summen,
  vorschlag,
  zuViel,
  type Art,
  type Raum,
  type Stand,
  type Unterkunft,
} from './rechnen'
import { useUnterbringung } from './useUnterbringung'

const { plan, query, bearbeitbar } = useUnterbringung()

type Zeile = Raum & { unterkunft: Unterkunft; position: number; zahlen: ReturnType<typeof addiere>; von: string }

const namen = computed(() => new Map(plan.value?.gruppen.map(({ id, name }) => [id, name])))
const zeilen = computed<Zeile[]>(() =>
  (plan.value?.unterkuenfte ?? []).flatMap((unterkunft, position) =>
    unterkunft.raeume.map((raum) => ({
      ...raum,
      unterkunft,
      position,
      zahlen: addiere(raum.belegungen),
      von: raum.reserviertFuer
        ? `Reserviert: ${raum.reserviertFuer}`
        : aufzaehlung(raum.belegungen.map(({ unterveranstaltungId }) => namen.value.get(unterveranstaltungId) ?? '')),
    }))
  )
)

const { mutate: aendern } = useSpeichern(
  (input: RouterInput['unterbringung']['raumPatch']) => apiClient.unterbringung.raumPatch.mutate(input),
  { laedt: [['unterbringung'], ['anmeldung']], fehler: 'Die Belegung konnte nicht gespeichert werden.' }
)

const geoeffnet = ref<string>()
const raum = computed(() => zeilen.value.find(({ id }) => id === geoeffnet.value))

const LEER = 'leer'
const RESERVIEREN = 'reservieren'
function belegen(zeile: Zeile, wert: string) {
  if (wert === RESERVIEREN) return void (geoeffnet.value = zeile.id)
  const gruppe = plan.value?.gruppen.find(({ id }) => id === wert)
  if (!gruppe || !plan.value) return aendern({ id: zeile.id, data: { belegungen: [], reserviertFuer: null } })
  // Wer schon im Raum ist, wird abgelöst. Vorgeschlagen sind Personen, die noch keinen Platz haben.
  const platz = { id: zeile.id, plaetze: zeile.plaetze, vorhanden: addiere([]), gesperrt: false }
  const zahlen = vorschlag([platz], offen(plan.value, gruppe), true)[zeile.id]!
  aendern({ id: zeile.id, data: { belegungen: [{ gruppeId: gruppe.id, ...zahlen }], reserviertFuer: null } })
}
const optionen = computed(() => [
  { wert: LEER, text: 'Niemand' },
  { wert: RESERVIEREN, text: 'Reservieren …' },
  ...(plan.value?.gruppen ?? []).map(({ id, name }) => ({ wert: id, text: name })),
])

const column = createColumnHelper<Zeile>()
// Mit Eingabefeldern braucht eine Zeile weniger Abstand
const eng = { body: 'py-2.5' }

const zahl = (art: Art, header: string) =>
  column.accessor(({ zahlen }) => zahlen[art], {
    id: art,
    header,
    enableSorting: true,
    cell: ({ row: { original } }) => {
      const [belegung] = original.belegungen
      // Teilen sich mehrere Gliederungen den Raum, stehen ihre Zahlen in der Blende
      if (!bearbeitbar.value || original.belegungen.length > 1) return original.zahlen[art] || ''
      return h(ZahlFeld, {
        label: `${original.unterkunft.name}, ${original.name}, ${header}`,
        modelValue: original.zahlen[art],
        disabled: belegung === undefined,
        'onUpdate:modelValue': (wert: number) => {
          const { unterveranstaltungId: gruppeId, ...zahlen } = belegung!
          aendern({ id: original.id, data: { belegungen: [{ gruppeId, ...zahlen, [art]: wert }] } })
        },
        onClick: (event: Event) => event.stopPropagation(),
      })
    },
    meta: { mobil: false, class: eng },
  })

const freiText = (zeile: Zeile) => {
  if (zuViel(zeile) > 0) return `${zuViel(zeile)} zu viel`
  if (zeile.reserviertFuer) return ''
  return frei(zeile) === 0 ? 'voll' : String(frei(zeile))
}

const standOptionen: { value: Stand; label: string }[] = [
  { value: 'frei', label: 'Frei' },
  { value: 'teilweise', label: 'Teilweise belegt' },
  { value: 'voll', label: 'Voll' },
  { value: 'zuViele', label: 'Zu viele' },
  { value: 'reserviert', label: 'Reserviert' },
]

const columns = [
  column.accessor('name', {
    id: 'search',
    header: 'Zimmer',
    enableSorting: true,
    enableColumnFilter: true,
    meta: { filter: { type: 'text', label: 'Zimmer oder Gliederung' } },
  }),
  column.accessor('plaetze', { header: 'Plätze', enableSorting: true, meta: { mobil: false } }),
  column.accessor('von', {
    header: 'Belegt von',
    enableSorting: true,
    size: 220,
    cell: ({ row: { original }, getValue }) => {
      if (!bearbeitbar.value) return getValue()
      const eine = !original.reserviertFuer && original.belegungen.length === 1
      return h('div', { onClick: (event: Event) => event.stopPropagation() }, [
        h(Auswahl, {
          class: 'min-w-44',
          label: `${original.unterkunft.name}, ${original.name}, belegt von`,
          wert: eine ? original.belegungen[0]!.unterveranstaltungId : '',
          text: getValue(),
          optionen: optionen.value,
          onWaehlen: (wert: string) => belegen(original, wert),
        }),
      ])
    },
    meta: { mobil: false, class: eng },
  }),
  zahl('weiblich', 'Weiblich'),
  zahl('maennlich', 'Männlich'),
  zahl('divers', 'Divers'),
  column.accessor((zeile) => belegt(zeile), {
    id: 'belegt',
    header: 'Belegt',
    enableSorting: true,
    cell: ({ getValue }) => getValue() || '',
    meta: { mobil: false },
  }),
  column.accessor(freiText, {
    id: 'frei',
    header: 'Frei',
    enableSorting: true,
    cell: ({ row: { original }, getValue }) =>
      h(
        'span',
        {
          class: [
            'whitespace-nowrap',
            zuViel(original) > 0
              ? 'font-semibold text-red-700 dark:text-red-400'
              : getValue() === 'voll' && 'text-slate-600 dark:text-gray-400',
          ],
        },
        getValue()
      ),
    meta: { mobil: false },
  }),
  column.accessor((zeile) => zeile.bemerkung ?? '', { id: 'bemerkung', header: 'Bemerkung', enableSorting: true, meta: { mobil: 'text' } }),
  // Auf dem Smartphone steht der Text statt der Eingabefelder, geändert wird in der Blende
  column.accessor((zeile) => `${zeile.von || 'Frei'}, ${belegt(zeile)} von ${zeile.plaetze} belegt`, {
    id: 'mobil',
    header: 'Belegung',
    meta: { hidden: true, mobil: 'text' },
  }),
  column.accessor(({ unterkunft }) => unterkunft.name, {
    id: 'ort',
    header: 'Ort',
    enableColumnFilter: true,
    meta: {
      optional: true,
      mobil: false,
      filter: {
        type: 'multi-select',
        options: async () => (plan.value?.unterkuenfte ?? []).map(({ id, name }) => ({ value: id, label: name })),
      },
    },
  }),
  column.accessor(({ belegungen }) => belegungen.length, {
    id: 'gliederung',
    header: 'Gliederung',
    enableColumnFilter: true,
    cell: ({ row }) => row.original.belegungen.map((b) => namen.value.get(b.unterveranstaltungId)).join(', '),
    meta: {
      optional: true,
      mobil: false,
      filter: {
        type: 'multi-select',
        options: async () => (plan.value?.gruppen ?? []).map(({ id, name }) => ({ value: id, label: name })),
      },
    },
  }),
  column.accessor(stand, {
    id: 'stand',
    header: 'Belegung',
    enableColumnFilter: true,
    cell: ({ getValue }) => standOptionen.find(({ value }) => value === getValue())?.label,
    meta: { optional: true, mobil: false, filter: { type: 'multi-select', options: standOptionen } },
  }),
]

const lokal = lokaleQuery<Zeile>(
  { zeilen, isFetching: query.isFetching, refetch: query.refetch },
  {
    gruppe: ({ position }) => position,
    sortierung: {
      search: ({ name }) => name,
      plaetze: ({ plaetze }) => plaetze,
      von: ({ von }) => von,
      weiblich: ({ zahlen }) => zahlen.weiblich,
      maennlich: ({ zahlen }) => zahlen.maennlich,
      divers: ({ zahlen }) => zahlen.divers,
      belegt: ({ zahlen }) => personen(zahlen),
      frei: (zeile) => frei(zeile) - zuViel(zeile),
      bemerkung: ({ bemerkung }) => bemerkung ?? '',
    },
    filter: {
      search: ({ name, von, unterkunft }, suche: string) =>
        `${unterkunft.name} ${name} ${von}`.toLocaleLowerCase('de').includes(suche.trim().toLocaleLowerCase('de')),
      ort: ({ unterkunft }, ids: string[]) => ids.length === 0 || ids.includes(unterkunft.id),
      gliederung: ({ belegungen }, ids: string[]) =>
        ids.length === 0 || belegungen.some(({ unterveranstaltungId }) => ids.includes(unterveranstaltungId)),
      stand: (zeile, werte: Stand[]) => werte.length === 0 || werte.includes(stand(zeile)),
    },
  }
)

const summe = ({ unterkunft }: Zeile) => {
  const { belegt, plaetze, frei } = summen(unterkunft)
  return `${belegt} von ${plaetze} belegt, ${frei} frei`
}
</script>

<template>
  <DataTable
    :query="lokal"
    :columns="columns"
    :initial-pagination="{ pageIndex: 0, pageSize: 25 }"
    :group-by="({ unterkunft }) => unterkunft.name"
    :group-info="summe"
    :einheit="['Zimmer oder Zelt', 'Zimmer und Zelte']"
    :nur-lesen="!bearbeitbar"
    @click="({ id }) => bearbeitbar && (geoeffnet = id)"
  />
  <RaumSheet
    v-if="raum && plan"
    :key="raum.id"
    :plan="plan"
    :raum="raum"
    @close="geoeffnet = undefined"
  />
</template>
