<script setup lang="ts">
import {
  ChevronDownIcon,
  ChevronUpDownIcon,
  ChevronUpIcon,
  LockClosedIcon,
  PencilSquareIcon,
  PlusIcon,
} from '@heroicons/vue/24/outline'
import { computed, ref, useTemplateRef } from 'vue'

import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'
import { useAusschreibungFelder } from '@/composables/useAusschreibungFelder'
import { CustomFieldTypeMapping } from '@codeanker/api'
import CrewFelder from './CrewFelder.vue'
import EigeneFelderDialoge from './EigeneFelderDialoge.vue'

const { ausschreibung } = useAusschreibung()
const { felder: data, eigeneFelder, feste } = useAusschreibungFelder()
const dialoge = useTemplateRef('dialoge')

const felder = computed(() =>
  data.value && [
    ...feste.value.map(({ name, typ, pflicht }) => ({ id: name, name, typ, pflicht, eigenes: false, herkunft: 'Landesverband' })),
    ...data.value.map(({ id: fieldId, name, type, required, unterveranstaltungId }) => ({
    id: fieldId,
    name,
    typ: CustomFieldTypeMapping[type].human,
    pflicht: required ? 'Ja' : 'Nein',
    eigenes: unterveranstaltungId !== null,
    herkunft: unterveranstaltungId === null ? 'Landesverband' : (ausschreibung.value?.gliederung.name ?? ''),
    })),
  ]
)

const spalten = [
  { key: 'name', name: 'Feld' },
  { key: 'typ', name: 'Feldtyp' },
  { key: 'pflicht', name: 'Pflichtfeld' },
  { key: 'herkunft', name: 'Herkunft' },
] as const
type Spalte = (typeof spalten)[number]['key']

// Ohne Auswahl gilt die Reihenfolge aus dem Anmeldeformular
const sortierung = ref<{ key: Spalte; absteigend: boolean }>()

function sortieren(key: Spalte) {
  if (sortierung.value?.key !== key) sortierung.value = { key, absteigend: false }
  else if (!sortierung.value.absteigend) sortierung.value = { key, absteigend: true }
  else sortierung.value = undefined
}

const sortierteFelder = computed(() => {
  if (!felder.value || !sortierung.value) return felder.value
  const { key, absteigend } = sortierung.value
  return [...felder.value].sort((a, b) => a[key].localeCompare(b[key], 'de') * (absteigend ? -1 : 1))
})
</script>

<template>
  <CrewFelder v-if="ausschreibung?.type === 'CREW'" />
  <template v-else>
  <div class="flex flex-col md:flex-row justify-between gap-4 mb-6">
    <p class="text-gray-500 dark:text-gray-400 max-w-2xl mb-0">
      Felder vom Landesverband gelten für alle Gliederungen und werden in den Einstellungen der Veranstaltung geändert.
    </p>
    <div class="flex flex-wrap items-start gap-2 shrink-0">
      <Button
        v-if="eigeneFelder.length > 1"
        color="secondary"
        class="flex items-center"
        @click="dialoge?.sortieren()"
      >
        <ChevronUpDownIcon class="size-5" />
        <span>Reihenfolge ändern</span>
      </Button>
      <Button
        class="flex items-center"
        @click="dialoge?.oeffnen()"
      >
        <PlusIcon class="size-5" />
        <span>Eigenes Feld hinzufügen</span>
      </Button>
    </div>
  </div>
  <Loading
    v-if="!felder"
    color="primary"
  />
  <p
    v-else-if="felder.length === 0"
    class="text-gray-500 dark:text-gray-400"
  >
    Noch keine Felder angelegt.
  </p>
  <div
    v-else
    class="overflow-x-auto"
  >
    <table class="w-full">
      <thead>
        <tr class="border-b-2 border-gray-300 dark:border-gray-700 text-left">
          <th
            v-for="{ key, name } in spalten"
            :key="key"
            class="font-semibold px-2 py-3 whitespace-nowrap"
            :aria-sort="sortierung?.key !== key ? 'none' : sortierung.absteigend ? 'descending' : 'ascending'"
          >
            <button
              type="button"
              class="inline-flex items-center gap-2 font-semibold"
              @click="sortieren(key)"
            >
              {{ name }}
              <component
                :is="
                  sortierung?.key !== key ? ChevronUpDownIcon : sortierung.absteigend ? ChevronDownIcon : ChevronUpIcon
                "
                class="size-4"
                aria-hidden="true"
              />
            </button>
          </th>
          <th class="px-2 py-3"><span class="sr-only">Aktionen</span></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="feld in sortierteFelder"
          :key="feld.id"
          class="even:bg-slate-50 dark:even:bg-slate-800"
        >
          <td class="px-2 py-3">{{ feld.name }}</td>
          <td class="px-2 py-3">{{ feld.typ }}</td>
          <td class="px-2 py-3">{{ feld.pflicht }}</td>
          <td class="px-2 py-3">
            <Badge
              :color="feld.eigenes ? 'secondary' : 'muted'"
              :text="feld.herkunft"
            />
          </td>
          <td class="px-2 py-3 text-right">
            <button
              v-if="feld.eigenes"
              type="button"
              :aria-label="`${feld.name} bearbeiten`"
              class="inline-flex rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-700"
              @click="dialoge?.oeffnen(feld.id)"
            >
              <PencilSquareIcon class="size-5" />
            </button>
            <span
              v-else
              class="inline-flex p-2 text-gray-500 dark:text-gray-400"
              title="Wird in den Einstellungen der Veranstaltung geändert"
            >
              <LockClosedIcon
                class="size-5"
                aria-hidden="true"
              />
              <span class="sr-only">Gesperrt</span>
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <EigeneFelderDialoge ref="dialoge" />
  </template>
</template>
