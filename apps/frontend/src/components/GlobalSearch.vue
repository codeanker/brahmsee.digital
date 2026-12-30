<script setup lang="ts">
import {
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Dialog,
  DialogPanel,
  DialogTitle,
} from '@headlessui/vue'
import {
  CalendarDaysIcon,
  ClipboardDocumentCheckIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  UserIcon,
} from '@heroicons/vue/24/outline'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { refDebounced, useEventListener } from '@vueuse/core'
import { computed, ref, watch, type Component } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'

import { apiClient } from '@/api'
import { anmeldungRoute } from '@/composables/useAnmeldung'
import { darfPlattform, istSystemAdmin, istTeilnehmend, verwaltetVeranstaltung } from '@/composables/useRechte'
import { formatAge } from '@/helpers/formatAge'
import { hervorheben } from '@/helpers/hervorheben'
import { AnmeldungStatusMapping } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

type Eintrag = { id: string; icon: Component; titel: string; text: string; to: RouteLocationRaw }

const showSearch = ref(false)
defineExpose({ showSearch })

useEventListener('keydown', (event: KeyboardEvent) => {
  if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || istTeilnehmend()) return
  event.preventDefault()
  showSearch.value = !showSearch.value
})

const route = useRoute()
const router = useRouter()
watch(
  () => route.fullPath,
  () => (showSearch.value = false)
)

const eingabe = ref('')
const begriff = refDebounced(
  computed(() => eingabe.value.trim()),
  250
)
watch(showSearch, () => (eingabe.value = ''))

const { data: treffer, isFetching } = useQuery({
  queryKey: ['search', begriff],
  queryFn: () => apiClient.search.search.query({ term: begriff.value }),
  enabled: computed(() => showSearch.value && begriff.value !== ''),
  placeholderData: keepPreviousData,
})

const schnellaktionen = computed<Eintrag[]>(() => {
  const aktion = (titel: string, text: string, name: string) => ({ id: name, icon: PlusIcon, titel, text, to: { name } })
  const admin = istSystemAdmin()
  const stammdaten = darfPlattform('stammdaten.bearbeiten')
  return [
    ...(darfPlattform('personen.bearbeiten') ? [aktion('Person anlegen', 'Personen', 'Verwaltung Person erstellen')] : []),
    ...(admin
      ? [
          aktion('Veranstaltung anlegen', 'Veranstaltungen', 'Verwaltung Veranstaltung erstellen'),
          aktion('Account anlegen', 'Accounts', 'Verwaltung Account erstellen'),
        ]
      : []),
    ...(stammdaten
      ? [
          aktion('Gliederung anlegen', 'Gliederungen', 'Verwaltung Gliederung Erstellen'),
          aktion('Ort anlegen', 'Orte', 'Verwaltung Ort erstellen'),
        ]
      : []),
  ]
})

const gruppen = computed(() => {
  const wort = begriff.value.toLowerCase()
  const daten = wort === '' ? undefined : treffer.value
  const personen: Eintrag[] = (daten?.personen ?? []).map((person) => ({
    id: `person-${person.id}`,
    icon: UserIcon,
    titel: `${person.firstname} ${person.lastname}`,
    text: [person.birthday && formatAge(person.birthday), person.gliederung?.name].filter(Boolean).join(', '),
    to: { name: 'Verwaltung Persondetails', params: { personId: person.id } },
  }))
  const anmeldungen: Eintrag[] = (daten?.anmeldungen ?? []).map(
    ({ id, status, createdAt, person, unterveranstaltung }) => ({
      id: `anmeldung-${id}`,
      icon: ClipboardDocumentCheckIcon,
      titel: `${person.firstname} ${person.lastname}, ${unterveranstaltung.veranstaltung.name}`,
      text:
        status === 'OFFEN'
          ? `Offen seit ${dayjs(createdAt).format('D. MMMM')}`
          : `${AnmeldungStatusMapping[status].human}, angemeldet am ${dayjs(createdAt).format('D. MMMM YYYY')}`,
      to: anmeldungRoute(
        verwaltetVeranstaltung(unterveranstaltung.veranstaltung.id)
          ? { type: 'veranstaltung', veranstaltungId: unterveranstaltung.veranstaltung.id }
          : { type: 'unterveranstaltung', unterveranstaltungId: unterveranstaltung.id },
        id
      ),
    })
  )
  const veranstaltungen: Eintrag[] = (daten?.veranstaltungen ?? []).map(({ id, name, beginn }) => ({
    id: `veranstaltung-${id}`,
    icon: CalendarDaysIcon,
    titel: name,
    text: dayjs(beginn).format('MMMM YYYY'),
    to: { name: 'Verwaltung Veranstaltungsdetails', params: { veranstaltungId: id } },
  }))
  return [
    { titel: 'Personen', eintraege: personen },
    { titel: 'Anmeldungen', eintraege: anmeldungen },
    {
      titel: 'Direkt zu',
      eintraege: [
        ...veranstaltungen,
        ...schnellaktionen.value.filter(({ titel }) => titel.toLowerCase().includes(wort)),
      ],
    },
  ].filter(({ eintraege }) => eintraege.length > 0)
})

const nichtsGefunden = computed(() => begriff.value !== '' && !isFetching.value && gruppen.value.length === 0)

function oeffnen(eintrag: Eintrag | null) {
  if (!eintrag) return
  showSearch.value = false
  router.push(eintrag.to)
}
</script>

<template>
  <Dialog
    :open="showSearch"
    class="relative z-modal"
    @close="showSearch = false"
  >
    <div class="fixed inset-0 bg-primary-950/40" />
    <div class="fixed inset-0 flex items-start justify-center overflow-y-auto px-5 pt-5 sm:pt-[92px]">
      <DialogPanel
        class="w-full max-w-[660px] overflow-hidden rounded-2xl bg-white text-primary-950 shadow-2xl dark:bg-dark-primary dark:text-gray-200 dark:ring-1 dark:ring-gray-700"
      >
        <DialogTitle class="sr-only">Suche</DialogTitle>
        <Combobox
          nullable
          :model-value="null"
          @update:model-value="oeffnen"
        >
          <div class="flex h-[60px] items-center gap-3 border-b border-slate-200 px-[22px] dark:border-gray-700">
            <MagnifyingGlassIcon class="size-[22px] shrink-0 text-slate-600 dark:text-gray-400" />
            <ComboboxInput
              auto-focus
              autocomplete="off"
              aria-label="Suchen"
              placeholder="Name oder Veranstaltung"
              class="h-full min-w-0 grow border-0 bg-transparent p-0 text-lg placeholder:text-slate-500 focus:outline-none focus:ring-0"
              @change="eingabe = $event.target.value"
            />
            <button
              type="button"
              class="rounded-md border border-slate-200 px-1.5 py-0.5 text-xs text-slate-600 dark:border-gray-700 dark:text-gray-400"
              aria-label="Suche schließen"
              @click="showSearch = false"
            >
              Esc
            </button>
          </div>

          <ComboboxOptions
            static
            as="div"
            class="max-h-[60vh] overflow-y-auto"
          >
            <div
              v-for="({ titel, eintraege }, index) in gruppen"
              :key="titel"
              role="group"
              :aria-label="titel"
              class="px-2.5 py-2"
              :class="{ 'border-t border-slate-200 dark:border-gray-700': titel === 'Direkt zu' && index > 0 }"
            >
              <span class="block px-3 pb-1.5 pt-1 text-sm font-semibold text-slate-600 dark:text-gray-400">
                {{ titel }}
              </span>
              <ComboboxOption
                v-for="eintrag in eintraege"
                :key="eintrag.id"
                v-slot="{ active }"
                :value="eintrag"
                as="template"
              >
                <div
                  class="flex min-h-[50px] cursor-pointer items-center gap-3 rounded-lg px-3 py-1"
                  :class="{ 'bg-primary-100 dark:bg-primary-950': active }"
                >
                  <component
                    :is="eintrag.icon"
                    class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
                  />
                  <span class="min-w-0 grow">
                    <span class="block truncate font-medium">
                      <template
                        v-for="({ text, markiert }, stelle) in hervorheben(eintrag.titel, begriff)"
                        :key="stelle"
                      >
                        <mark
                          v-if="markiert"
                          class="rounded-sm bg-primary-200 text-inherit dark:bg-primary-800"
                          >{{ text }}</mark
                        ><template v-else>{{ text }}</template>
                      </template>
                    </span>
                    <span class="block truncate text-sm text-slate-600 dark:text-gray-400">{{ eintrag.text }}</span>
                  </span>
                  <span
                    v-if="active"
                    class="hidden shrink-0 text-primary-900 dark:text-primary-300 sm:block"
                    aria-hidden="true"
                    >Öffnen ↵</span
                  >
                </div>
              </ComboboxOption>
            </div>
          </ComboboxOptions>

          <p
            v-if="nichtsGefunden"
            class="mb-0 px-6 py-10 text-center"
            role="status"
          >
            Nichts gefunden zu „{{ begriff }}“.
          </p>
        </Combobox>
      </DialogPanel>
    </div>
  </Dialog>
</template>
