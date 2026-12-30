<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import VeranstaltungCard from '@/components/UIComponents/VeranstaltungCard.vue'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { mappingOptions } from '@/components/Table/filterOptions'
import { VeranstaltungArtMapping } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

const { setTitle } = useRouteTitle()
setTitle('Veranstaltungen')

const { data: veranstaltungen, isPending } = useQuery({
  queryKey: ['veranstaltung', 'list'],
  queryFn: () => apiClient.veranstaltung.list.query(),
})

const search = ref('')
const year = ref('')
const art = ref('')
const tab = ref<'aktuell' | 'vergangen' | 'entwuerfe'>('aktuell')

const sorted = computed(() =>
  [...(veranstaltungen.value ?? [])].sort((a, b) => dayjs(a.beginn).valueOf() - dayjs(b.beginn).valueOf())
)
const veroeffentlicht = computed(() => sorted.value.filter((v) => !v.entwurf))
const tabs = computed(() => [
  {
    id: 'aktuell' as const,
    name: 'Laufend und geplant',
    items: veroeffentlicht.value.filter((v) => !dayjs().isAfter(v.ende, 'day')),
  },
  {
    id: 'vergangen' as const,
    name: 'Vergangen',
    items: veroeffentlicht.value.filter((v) => dayjs().isAfter(v.ende, 'day')).reverse(),
  },
  // Entwürfe liefert der Server nur an Admins
  ...(loggedInAccount.value?.role === 'ADMIN'
    ? [{ id: 'entwuerfe' as const, name: 'Entwürfe', items: sorted.value.filter((v) => v.entwurf) }]
    : []),
])

/** Auf dem Smartphone ersetzen diese Knöpfe Reiter und Auswahlfelder */
const knoepfe = computed(() => {
  const [aktuell, ...weitere] = tabs.value
  const vorhanden = new Set(aktuell.items.map((v) => v.art))
  return [
    { name: `Alle ${aktuell.items.length}`, tab: aktuell.id, art: '' },
    ...mappingOptions(VeranstaltungArtMapping)
      .filter(({ value }) => vorhanden.has(value as never))
      .map(({ value, label }) => ({ name: label.replace(' und Familien', ''), tab: aktuell.id, art: String(value) })),
    ...weitere.filter(({ items }) => items.length > 0).map(({ id, name }) => ({ name, tab: id, art: '' })),
  ]
})

const years = computed(() => [...new Set(sorted.value.map((v) => dayjs(v.beginn).format('YYYY')))])

const filtered = computed(() =>
  (tabs.value.find(({ id }) => id === tab.value)?.items ?? []).filter(
    (v) =>
      v.name.toLowerCase().includes(search.value.trim().toLowerCase()) &&
      (art.value === '' || v.art === art.value) &&
      (year.value === '' || dayjs(v.beginn).format('YYYY') === year.value)
  )
)
</script>

<template>
  <PageHeader
    title="Veranstaltungen"
    description="Wähle eine Veranstaltung, um sie zu verwalten"
  >
    <Button
      v-if="loggedInAccount?.role === 'ADMIN'"
      class="flex items-center"
      :to="{ name: 'Verwaltung Veranstaltung erstellen' }"
    >
      <PlusIcon class="size-5" />
      <span>Hauptveranstaltung anlegen</span>
    </Button>
  </PageHeader>

  <div class="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 md:hidden">
    <button
      v-for="knopf in knoepfe"
      :key="knopf.name"
      type="button"
      :aria-pressed="tab === knopf.tab && art === knopf.art"
      class="h-[42px] shrink-0 rounded-full border px-4 font-medium"
      :class="
        tab === knopf.tab && art === knopf.art
          ? 'border-primary-700 bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-200'
          : 'border-gray-200 dark:border-gray-700'
      "
      @click="((tab = knopf.tab), (art = knopf.art))"
    >
      {{ knopf.name }}
    </button>
  </div>

  <div class="flex gap-x-7 overflow-x-auto border-b max-md:hidden border-gray-300 dark:border-gray-700 mb-5">
    <button
      v-for="{ id, name, items } in tabs"
      :key="id"
      type="button"
      :aria-pressed="tab === id"
      class="-mb-px flex items-center gap-x-2 whitespace-nowrap border-b-2 px-0.5 pb-3.5 pt-2"
      :class="
        tab === id
          ? 'border-primary-700 font-semibold text-primary-700 dark:border-primary-400 dark:text-primary-400'
          : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-primary-700'
      "
      @click="tab = id"
    >
      {{ name }}
      <span
        class="rounded-full px-2 py-0.5 text-sm font-medium"
        :class="tab === id ? 'bg-primary-100 dark:bg-primary-950' : 'bg-gray-100 dark:bg-gray-800'"
        >{{ items.length }}</span
      >
    </button>
  </div>

  <div class="mb-5 grid grid-cols-1 gap-3.5 max-md:hidden sm:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,3fr)]">
    <label class="font-medium">
      Veranstaltung
      <input
        v-model="search"
        type="search"
        class="mt-1.5 font-normal"
        placeholder="Name suchen"
      />
    </label>
    <label class="font-medium">
      Art
      <select
        v-model="art"
        class="mt-1.5 font-normal"
      >
        <option value="">Alle Arten</option>
        <option
          v-for="{ value, label } in mappingOptions(VeranstaltungArtMapping)"
          :key="value"
          :value="value"
        >
          {{ label }}
        </option>
      </select>
    </label>
    <label class="font-medium">
      Jahr
      <select
        v-model="year"
        class="mt-1.5 font-normal"
      >
        <option value="">Alle Jahre</option>
        <option
          v-for="option in years"
          :key="option"
          :value="option"
        >
          {{ option }}
        </option>
      </select>
    </label>
  </div>

  <Loading
    v-if="isPending"
    color="primary"
  />
  <div
    v-else-if="filtered.length > 0"
    class="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-5 xl:grid-cols-3"
  >
    <VeranstaltungCard
      v-for="veranstaltung in filtered"
      :key="veranstaltung.id"
      :veranstaltung="veranstaltung"
    />
  </div>
  <p
    v-else
    class="text-gray-500 dark:text-gray-400"
  >
    Keine Veranstaltung gefunden.
  </p>
</template>
