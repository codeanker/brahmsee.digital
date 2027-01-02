<script setup lang="ts">
import { SquaresPlusIcon } from '@heroicons/vue/24/outline'
import { createColumnHelper, type FilterOption } from '@tanstack/vue-table'
import { computed, h, ref } from 'vue'

import DataTable from '@/components/Table/DataTable.vue'
import { lokaleQuery } from '@/components/Table/lokaleQuery'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { antwort, darfAnhaenger, istNachweis, kurzname, type Feld } from './angaben'
import PersonSheet from './PersonSheet.vue'
import { name, type Crew, type Person } from './rechnen'
import { useCrew } from './useCrew'

const { plan } = defineProps<{ plan: Crew }>()
const { query, bearbeitbar, darfHier } = useCrew()
const { felder } = plan

const angabe = (person: Person, feld: Feld) => antwort(feld, person.angaben[feld.id], plan.ende)

const kennzahlen = computed(() =>
  felder.slice(0, 4).map((feld) => {
    const antworten = plan.personen.map((person) => angabe(person, feld))
    if (darfAnhaenger(feld)) {
      return { text: 'dürfen mit Anhänger fahren', wert: antworten.filter(({ werte }) => werte.some((wert) => /E$/.test(wert))).length }
    }
    const wert = antworten.filter(({ stand }) => stand === 'vorhanden').length
    return { text: istNachweis(feld) ? `${kurzname(feld)} gültig` : `mit ${feld.name}`, wert }
  })
)

const KEINE = 'keine'
function filterFuer(feld: Feld): FilterOption[] | undefined {
  const keine = { value: KEINE, label: 'Ohne Angabe' }
  if (istNachweis(feld)) return [{ value: 'vorhanden', label: 'Gültig' }, { value: 'abgelaufen', label: 'Abgelaufen' }, keine]
  if (feld.type === 'BASIC_SWITCH' || feld.type === 'BASIC_CHECKBOX') return ['Ja', 'Nein'].map((text) => ({ value: text, label: text }))
  if (!['BASIC_SELECT', 'BASIC_RADIO', 'BASIC_MULTI_SELECT'].includes(feld.type)) return undefined
  return [...(feld.options ?? []).filter((text) => !/^kein/i.test(text)).map((text) => ({ value: text, label: text })), keine]
}
const passt = (person: Person, feld: Feld, werte: string[]) => {
  const { stand, werte: hat } = angabe(person, feld)
  return werte.length === 0 || werte.includes(stand) || hat.some((wert) => werte.includes(wert))
}

const aufgabe = ({ aufgabeId }: Person) => plan.aufgaben.find(({ id }) => id === aufgabeId)?.name ?? ''
const shirt = ({ tshirtGroesse, tshirtBestellt }: Person) => tshirtGroesse?.name ?? (tshirtBestellt ? '' : 'keins')
const grau = (text: string) => h('span', { class: 'text-gray-600 dark:text-gray-400' }, text)

const column = createColumnHelper<Person>()
const kopf = { header: 'whitespace-normal hyphens-auto [&_button]:text-left [&_svg]:shrink-0', body: 'whitespace-nowrap' }
const columns = [
  column.display({
    id: 'foto',
    size: 66,
    header: 'Foto',
    cell: ({ row: { original } }) =>
      h(UserLogo, {
        firstname: original.person.firstname,
        lastname: original.person.lastname,
        photoId: original.person.photoId,
        personId: original.person.id,
        cssClasses: 'size-9 max-md:size-[42px]',
      }),
    meta: { class: { body: 'py-2.5' }, hidden: !plan.fotoAbfragen, mobil: plan.fotoAbfragen ? 'bild' : false },
  }),
  column.accessor(name, {
    id: 'search',
    header: 'Person',
    enableSorting: true,
    enableColumnFilter: true,
    meta: { class: { body: 'whitespace-nowrap' }, filter: { type: 'text', label: 'Person' } },
  }),
  column.accessor(aufgabe, {
    id: 'aufgabe',
    header: 'Aufgabe',
    enableSorting: true,
    enableColumnFilter: true,
    meta: {
      mobil: 'text',
      filter: {
        type: 'multi-select',
        options: async () => plan.aufgaben.map((a) => ({ value: a.id, label: a.name })),
      },
    },
  }),
  ...felder.map((feld, i) => {
    const optionen = filterFuer(feld)
    return column.accessor((person) => angabe(person, feld).text, {
      id: feld.id,
      header: kurzname(feld),
      enableSorting: true,
      enableColumnFilter: optionen !== undefined,
      cell: ({ row: { original } }) => {
        const { stand, text } = angabe(original, feld)
        if (stand === 'keine') return grau('keine')
        return stand === 'abgelaufen' ? h(Badge, { color: 'warning', text }) : text
      },
      meta: {
        class: kopf,
        filter: optionen && { type: 'multi-select' as const, order: i + 1, optional: i > 2, options: optionen },
      },
    })
  }),
  column.accessor(shirt, {
    id: 'tshirt',
    header: 'T-Shirt',
    enableSorting: true,
    cell: ({ getValue }) => (getValue() === '' || getValue() === 'keins' ? grau(getValue() || 'offen') : getValue()),
    meta: { hidden: computed(() => !plan.personen.some(({ tshirtBestellt }) => tshirtBestellt)) },
  }),
]

const lokal = lokaleQuery<Person>(
  { zeilen: computed(() => plan.personen), isFetching: query.isFetching, refetch: query.refetch },
  {
    sortierung: {
      search: name,
      aufgabe,
      tshirt: shirt,
      ...Object.fromEntries(felder.map((feld) => [feld.id, (person: Person) => angabe(person, feld).sortierung])),
    },
    filter: {
      search: (person, suche: string) => name(person).toLocaleLowerCase('de').includes(suche.trim().toLocaleLowerCase('de')),
      aufgabe: ({ aufgabeId }, ids: string[]) => ids.length === 0 || (aufgabeId !== null && ids.includes(aufgabeId)),
      ...Object.fromEntries(felder.map((feld) => [feld.id, (person: Person, werte: string[]) => passt(person, feld, werte)])),
    },
  }
)

const geoeffnet = ref<string>()
const person = computed(() => plan.personen.find(({ id }) => id === geoeffnet.value))
</script>

<template>
  <Kennzahlen
    v-if="kennzahlen.length > 0"
    :zahlen="kennzahlen"
  />
  <DataTable
    :query="lokal"
    :columns="columns"
    :initial-pagination="{ pageIndex: 0, pageSize: 14 }"
    :nur-lesen="!bearbeitbar"
    @click="({ id }) => bearbeitbar && (geoeffnet = id)"
  />
  <div
    v-if="darfHier('einstellungen.ansehen')"
    class="mt-5 flex flex-wrap gap-2"
  >
    <Button
      v-for="ausschreibung in plan.ausschreibungen"
      :key="ausschreibung.id"
      color="outline"
      class="flex items-center"
      :to="{ name: 'Ausschreibung Felder', params: { unterveranstaltungId: ausschreibung.id } }"
    >
      <SquaresPlusIcon class="size-5" />
      <span
        >Felder der Crew-Ausschreibung<template v-if="plan.ausschreibungen.length > 1"> {{ ausschreibung.name }}</template>
        bearbeiten</span
      >
    </Button>
  </div>
  <PersonSheet
    v-if="person"
    :key="person.id"
    :crew="plan"
    :person="person"
    @close="geoeffnet = undefined"
  />
</template>
