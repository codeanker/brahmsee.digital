<script setup lang="ts">
import { ListBulletIcon } from '@heroicons/vue/24/outline'
import { createColumnHelper } from '@tanstack/vue-table'
import { computed, h, ref } from 'vue'

import DataTable from '@/components/Table/DataTable.vue'
import { lokaleQuery } from '@/components/Table/lokaleQuery'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import { mehrzahl } from '@/helpers/mehrzahl'
import { istIn, nachtName, tageVon, tagMonat, zeitraumName } from '@/helpers/naechte'
import { vorOrt } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import AufgabenDialog from './AufgabenDialog.vue'
import Balken from './Balken.vue'
import PersonSheet from './PersonSheet.vue'
import { abschnitte, inNacht, name, type Crew, type Person } from './rechnen'
import { useCrew, useCrewPlanung } from './useCrew'

const { plan } = defineProps<{ plan: Crew }>()
const { query, bearbeitbar } = useCrew()

const { mitVorschau, greifen } = useCrewPlanung(plan.naechte)
const personen = computed(() => mitVorschau(plan.personen))
const zimmer = computed(
  () => new Map(plan.haeuser.flatMap((haus) => haus.raeume.map((raum) => [raum.id, { ...raum, haus: haus.name }])))
)
/** Gleich benannte Zimmer in zwei Häusern unterscheidet nur das Haus */
const zimmerText = (id: string | null) => {
  const raum = id === null ? undefined : zimmer.value.get(id)
  if (!raum) return ''
  const mehrfach = [...zimmer.value.values()].filter((anderes) => anderes.name === raum.name).length > 1
  return mehrfach ? `${raum.name}, ${raum.haus}` : raum.name
}
const ohneZimmer = ({ naechte, raumId }: Person) => naechte.length > 0 && raumId === null

const OHNE = 'ohne'
const aufgabeVon = ({ aufgabeId }: Person) => plan.aufgaben.find(({ id }) => id === aufgabeId)
const position = ({ aufgabeId }: Person) => {
  const i = plan.aufgaben.findIndex(({ id }) => id === aufgabeId)
  return i === -1 ? plan.aufgaben.length : i
}
const gruppenzeile = (person: Person) => {
  const anzahl = plan.personen.filter(({ aufgabeId }) => aufgabeId === person.aufgabeId).length
  return [aufgabeVon(person)?.beschreibung, mehrzahl(anzahl, 'Person', 'Personen')].filter(Boolean).join(', ')
}

const kennzahlen = computed(() => {
  const jeNacht = plan.naechte.map((nacht) => ({ nacht, anzahl: inNacht(personen.value, nacht) }))
  const vollste = jeNacht.reduce((a, b) => (b.anzahl > a.anzahl ? b : a), { nacht: plan.beginn, anzahl: 0 })
  const offen = personen.value.filter(ohneZimmer).length
  return [
    { text: 'Personen', wert: personen.value.length },
    { text: `in der vollsten Nacht (${nachtName(vollste.nacht)})`, wert: vollste.anzahl },
    { text: 'Übernachtungen', wert: jeNacht.reduce((n, { anzahl }) => n + anzahl, 0) },
    { text: 'ohne Zimmer', wert: offen, farbe: offen > 0 ? ('schlecht' as const) : undefined },
  ]
})

const column = createColumnHelper<Person>()
const { naechte } = plan
const imAufbau = (nacht: Date) => nacht < plan.beginn
const linie = (i: number) => {
  const beginntBlock = i === 0 || imAufbau(naechte[i - 1]!) !== imAufbau(naechte[i]!)
  return beginntBlock ? 'border-l border-l-slate-300 dark:border-l-gray-600' : 'border-l border-l-slate-200 dark:border-l-gray-700'
}
const amEnde = 'border-l border-l-slate-300 text-right dark:border-l-gray-600'
const fuss = 'border-t border-slate-300 bg-slate-100 px-2.5 py-2.5 font-semibold dark:border-gray-600 dark:bg-slate-800'

const spalteFuerNacht = (nacht: Date, i: number) =>
  column.display({
    id: `nacht-${i}`,
    size: 127,
    header: () =>
      h('span', { 'data-nacht': '', class: 'block w-full text-center' }, [
        nachtName(nacht),
        h('span', { class: 'block text-[13px] font-normal text-slate-600 dark:text-gray-400' }, tagMonat(nacht)),
      ]),
    cell: ({ row: { original: person } }) => {
      const alle = abschnitte(naechte, person.naechte)
      if (alle.length === 0 && i === 0) {
        return h('span', { class: 'absolute inset-y-0 left-3 z-[1] flex items-center whitespace-nowrap text-slate-600 dark:text-gray-400' }, 'übernachtet nicht')
      }
      const abschnitt = alle.find(({ start }) => start === i)
      if (!abschnitt) return
      const text = zeitraumName(nacht, dayjs(nacht).add(abschnitt.laenge, 'day').toDate())
      // Der Balken liegt über den Zellen der Nächte, für die er steht
      return h(
        'div',
        { class: 'absolute inset-y-1 left-1 z-[1] flex', style: { width: `calc(${abschnitt.laenge * 100}% + ${abschnitt.laenge - 9}px)` } },
        h(Balken, {
          text,
          label: `${name(person)}, ${text}`,
          bearbeitbar: bearbeitbar.value,
          onGreifen: (kante, event) => greifen(person, abschnitt, kante, event),
        })
      )
    },
    footer: () => inNacht(personen.value, nacht),
    meta: {
      mobil: false,
      class: {
        header: `px-1.5 pb-2 pt-0.5 ${linie(i)}`,
        body: `relative h-[34px] p-0 ${linie(i)}`,
        footer: `${fuss} text-center ${linie(i)}`,
      },
    },
  })

const bloecke = [
  { id: 'aufbau', name: 'Aufbau', spalten: naechte.map((nacht, i) => ({ nacht, i })).filter(({ nacht }) => imAufbau(nacht)) },
  { id: 'veranstaltung', name: 'Veranstaltung', spalten: naechte.map((nacht, i) => ({ nacht, i })).filter(({ nacht }) => !imAufbau(nacht)) },
].filter(({ spalten }) => spalten.length > 0)

const tagOptionen = tageVon(naechte).map((tag) => ({ value: tag.getTime(), label: dayjs(tag).format('dddd, DD.MM.') }))
const reist = (art: 'von' | 'bis') => (person: Person) => vorOrt(person)?.[art]
const trifft = (wert: number | string, werte: (number | string)[]) => werte.length === 0 || werte.includes(wert)
const datum = (tag: Date | undefined) => (tag ? dayjs(tag).format('dd DD.MM.') : '')
const eng = { header: 'pb-2 align-bottom', body: 'py-1 whitespace-nowrap' }

const columns = [
  column.accessor(name, {
    id: 'search',
    header: 'Person',
    enableColumnFilter: true,
    footer: 'Übernachtungen',
    meta: { class: { ...eng, body: `${eng.body} font-medium`, footer: `${fuss} text-left` }, filter: { type: 'text', label: 'Person' } },
  }),
  column.accessor(({ raumId }) => zimmerText(raumId), {
    id: 'zimmer',
    header: 'Zimmer',
    enableColumnFilter: true,
    cell: ({ row: { original }, getValue }) =>
      ohneZimmer(original) ? h(Badge, { color: 'danger', text: 'fehlt' }) : getValue(),
    footer: '',
    meta: {
      mobil: 'text',
      class: { ...eng, footer: fuss },
      filter: {
        type: 'multi-select',
        order: 2,
        options: async () => [
          { value: OHNE, label: 'Ohne Zimmer' },
          ...[...zimmer.value.keys()].map((id) => ({ value: id, label: zimmerText(id) })),
        ],
      },
    },
  }),
  column.accessor((person) => aufgabeVon(person)?.name ?? '', {
    id: 'aufgabe',
    header: 'Aufgabe',
    enableColumnFilter: true,
    meta: {
      optional: true,
      mobil: false,
      class: eng,
      filter: {
        type: 'multi-select',
        order: 1,
        options: async () => [...plan.aufgaben.map(({ id, name }) => ({ value: id, label: name })), { value: OHNE, label: 'Ohne Aufgabe' }],
      },
    },
  }),
  ...(['von', 'bis'] as const).map((art, i) =>
    column.accessor((person) => datum(reist(art)(person)), {
      id: art,
      header: art === 'von' ? 'Anreise' : 'Abreise',
      enableColumnFilter: true,
      meta: { optional: true, mobil: false, class: eng, filter: { type: 'multi-select', order: 3 + i, options: tagOptionen } },
    })
  ),
  ...bloecke.map(({ id, name, spalten }) =>
    column.group({
      id,
      header: () => h('span', { class: 'block w-full text-center text-[13px] font-medium text-slate-600 dark:text-gray-400' }, name),
      columns: spalten.map(({ nacht, i }) => spalteFuerNacht(nacht, i)),
      meta: { class: { header: `px-1.5 pt-2 ${linie(spalten[0]!.i)}` } },
    })
  ),
  column.accessor(({ naechte }) => naechte.length, {
    id: 'naechte',
    header: 'Nächte',
    enableColumnFilter: true,
    size: 90,
    footer: () => personen.value.reduce((n, person) => n + person.naechte.length, 0),
    meta: {
      mobil: false,
      class: { header: `${eng.header} ${amEnde} [&>*]:justify-end`, body: `py-1 ${amEnde}`, footer: `${fuss} ${amEnde}` },
      filter: {
        type: 'multi-select',
        label: 'Übernachtet in',
        optional: true,
        options: naechte.map((nacht) => ({ value: nacht.getTime(), label: `${nachtName(nacht)}, ${tagMonat(nacht)}` })),
      },
    },
  }),
  column.accessor(
    ({ naechte: n }) => {
      const text = abschnitte(naechte, n).map(({ start, laenge }) => zeitraumName(naechte[start]!, dayjs(naechte[start]).add(laenge, 'day').toDate()))
      return text.length === 0 ? 'übernachtet nicht' : `${text.join(' und ')}, ${mehrzahl(n.length, 'Nacht', 'Nächte')}`
    },
    { id: 'mobil', header: 'Übernachtung', meta: { hidden: true, mobil: 'text' } }
  ),
]

const lokal = lokaleQuery<Person>(
  { zeilen: personen, isFetching: query.isFetching, refetch: query.refetch },
  {
    gruppe: position,
    filter: {
      search: (person, suche: string) => name(person).toLocaleLowerCase('de').includes(suche.trim().toLocaleLowerCase('de')),
      zimmer: ({ raumId }, ids: string[]) => trifft(raumId ?? OHNE, ids),
      aufgabe: ({ aufgabeId }, ids: string[]) => trifft(aufgabeId ?? OHNE, ids),
      von: (person, tage: number[]) => trifft(reist('von')(person)?.getTime() ?? 0, tage),
      bis: (person, tage: number[]) => trifft(reist('bis')(person)?.getTime() ?? 0, tage),
      naechte: (person, tage: number[]) => tage.length === 0 || tage.some((tag) => istIn(person.naechte, new Date(tag))),
    },
  }
)

const geoeffnet = ref<string>()
const person = computed(() => plan.personen.find(({ id }) => id === geoeffnet.value))
const aufgaben = ref(false)
</script>

<template>
  <Kennzahlen :zahlen="kennzahlen" />
  <DataTable
    :query="lokal"
    :columns="columns"
    :initial-pagination="{ pageIndex: 0, pageSize: 1000 }"
    :group-by="(person) => aufgabeVon(person)?.name ?? 'Ohne Aufgabe'"
    :group-info="gruppenzeile"
    :nur-lesen="!bearbeitbar"
    hide-pagination
    @click="({ id }) => bearbeitbar && (geoeffnet = id)"
  />
  <div
    v-if="bearbeitbar"
    class="mt-4 flex flex-wrap items-center justify-between gap-3"
  >
    <p class="mb-0 text-slate-600 dark:text-gray-400">
      <span class="max-md:hidden">Zum Ändern den Balken an den Enden ziehen oder anklicken.</span>
      <span class="md:hidden">Zum Ändern eine Person antippen.</span>
    </p>
    <Button
      color="outline"
      class="flex items-center"
      @click="aufgaben = true"
    >
      <ListBulletIcon class="size-5" />
      <span>Aufgaben bearbeiten</span>
    </Button>
  </div>
  <PersonSheet
    v-if="person"
    :key="person.id"
    :crew="plan"
    :person="person"
    @close="geoeffnet = undefined"
  />
  <AufgabenDialog
    v-if="aufgaben"
    :crew="plan"
    @close="aufgaben = false"
  />
</template>
