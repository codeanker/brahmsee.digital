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
import { dayjs } from '@codeanker/helpers'

const { setTitle } = useRouteTitle()
setTitle('Veranstaltungen')

const { data: veranstaltungen, isPending } = useQuery({
  queryKey: ['veranstaltung', 'list'],
  queryFn: () => apiClient.veranstaltung.list.query(),
})

const search = ref('')
const year = ref('')
const showPast = ref(false)

const sorted = computed(() =>
  [...(veranstaltungen.value ?? [])].sort((a, b) => dayjs(a.beginn).valueOf() - dayjs(b.beginn).valueOf())
)
const current = computed(() => sorted.value.filter((v) => !dayjs().isAfter(v.ende)))
const past = computed(() => sorted.value.filter((v) => dayjs().isAfter(v.ende)).reverse())

const tabs = computed(() => [
  { name: 'Laufend und geplant', past: false, count: current.value.length },
  { name: 'Vergangen', past: true, count: past.value.length },
])

const years = computed(() => [...new Set(sorted.value.map((v) => dayjs(v.beginn).format('YYYY')))])

const filtered = computed(() =>
  (showPast.value ? past.value : current.value).filter(
    (v) =>
      v.name.toLowerCase().includes(search.value.trim().toLowerCase()) &&
      (year.value === '' || dayjs(v.beginn).format('YYYY') === year.value)
  )
)
</script>

<template>
  <PageHeader
    title="Veranstaltungen"
    description="Wähle eine Veranstaltung, um sie zu verwalten."
  >
    <Button
      v-if="loggedInAccount?.role === 'ADMIN'"
      class="flex items-center"
      :to="{ name: 'Verwaltung Veranstaltung erstellen' }"
    >
      <PlusIcon class="size-5" />
      <span>Veranstaltung anlegen</span>
    </Button>
  </PageHeader>

  <div class="flex gap-x-5 border-b border-gray-300 dark:border-gray-700 mb-5">
    <button
      v-for="tab in tabs"
      :key="tab.name"
      type="button"
      :aria-pressed="showPast === tab.past"
      class="-mb-px flex items-center gap-x-2 border-b-2 px-1 py-2"
      :class="
        showPast === tab.past
          ? 'border-primary-700 font-semibold text-primary-700 dark:text-primary-400'
          : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-primary-700'
      "
      @click="showPast = tab.past"
    >
      {{ tab.name }}
      <span class="rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-xs font-medium">{{ tab.count }}</span>
    </button>
  </div>

  <div class="flex flex-col sm:flex-row gap-3 mb-5">
    <input
      v-model="search"
      type="search"
      class="sm:max-w-sm"
      placeholder="Veranstaltung suchen"
      aria-label="Veranstaltung suchen"
    />
    <select
      v-model="year"
      class="sm:w-40"
      aria-label="Jahr"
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
  </div>

  <Loading
    v-if="isPending"
    color="primary"
  />
  <div
    v-else-if="filtered.length > 0"
    class="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4"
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
