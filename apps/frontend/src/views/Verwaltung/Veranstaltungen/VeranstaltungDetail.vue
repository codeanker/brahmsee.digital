<script setup lang="ts">
import { PencilSquareIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import Button from '@/components/UIComponents/Button.vue'
import CircularProgress from '@/components/UIComponents/CircularProgress.vue'
import InfoList from '@/components/UIComponents/InfoList.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useAnmeldungenCount } from '@/composables/useAnmeldungenCount'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { belegungInProzent } from '@/helpers/belegung'
import { dayjs, formatCurrency, formatDate, formatDateWith } from '@codeanker/helpers'

const { setTitle } = useRouteTitle()
setTitle('Übersicht')

const route = useRoute()
const { veranstaltung } = useAktiveVeranstaltung()
const { data: anmeldungen } = useAnmeldungenCount(() => ({
  type: 'veranstaltung',
  veranstaltungId: route.params.veranstaltungId as string,
}))

const dateFormat = 'dddd, DD. MMMM YYYY'

const beschreibung = computed(() => {
  if (!veranstaltung.value) return ''
  const { beginn, ende, ort } = veranstaltung.value
  return [`${formatDate(beginn)} bis ${formatDate(ende)}`, ort?.name].filter(Boolean).join(', ')
})

const meldeschluss = computed(() => {
  if (!veranstaltung.value) return ''
  const tage = dayjs(veranstaltung.value.meldeschluss).startOf('day').diff(dayjs().startOf('day'), 'day')
  if (tage < 0) return 'Vorbei'
  if (tage === 0) return 'Heute'
  return tage === 1 ? '1 Tag' : `${tage} Tage`
})

const infos = computed(() => {
  if (!veranstaltung.value) return []
  const v = veranstaltung.value
  return [
    { title: 'Beginn', value: formatDateWith(v.beginn, dateFormat) },
    { title: 'Ende', value: formatDateWith(v.ende, dateFormat) },
    { title: 'Anmeldung ab', value: formatDateWith(v.meldebeginn, dateFormat) },
    { title: 'Meldeschluss', value: formatDateWith(v.meldeschluss, dateFormat) },
    { title: 'Ort', value: v.ort?.name ?? '' },
    { title: 'Beitrag', value: formatCurrency(v.teilnahmegebuehr) },
    { title: 'Zielgruppe', value: v.zielgruppe ?? '' },
    { title: 'Adresse der Webseite', value: v.hostname?.hostname ?? '' },
  ]
})
</script>

<template>
  <Loading
    v-if="!veranstaltung"
    color="primary"
  />
  <template v-else>
    <PageHeader
      :title="veranstaltung.name"
      :description="beschreibung"
    >
      <Button
        color="secondary"
        class="flex items-center"
        :to="{ name: 'VerwaltungVeranstaltungEdit' }"
      >
        <PencilSquareIcon class="size-5" />
        <span>Bearbeiten</span>
      </Button>
      <Button
        class="flex items-center"
        :to="{ name: 'UnterveranstaltungCreate', params: { veranstaltungId: veranstaltung.id } }"
      >
        <PlusIcon class="size-5" />
        <span>Ausschreibung anlegen</span>
      </Button>
    </PageHeader>

    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
      <RouterLink
        :to="{ name: 'Verwaltung Veranstaltung Anmeldungen' }"
        class="card hover:border-primary-700 transition"
      >
        <span class="text-gray-500 dark:text-gray-400">Bestätigt</span>
        <span class="block text-3xl font-bold my-1">{{ anmeldungen?.BESTAETIGT ?? 0 }}</span>
        <span class="text-sm text-gray-500 dark:text-gray-400">von {{ veranstaltung.maxTeilnehmende }} Plätzen</span>
      </RouterLink>
      <RouterLink
        :to="{ name: 'Verwaltung Veranstaltung Anmeldungen' }"
        class="card hover:border-primary-700 transition"
      >
        <span class="text-gray-500 dark:text-gray-400">Offen</span>
        <span class="block text-3xl font-bold my-1">{{ anmeldungen?.OFFEN ?? 0 }}</span>
        <span class="text-sm text-gray-500 dark:text-gray-400">warten auf eine Entscheidung</span>
      </RouterLink>
      <RouterLink
        :to="{ name: 'Verwaltung Veranstaltung Ausschreibungen' }"
        class="card hover:border-primary-700 transition"
      >
        <span class="text-gray-500 dark:text-gray-400">Ausschreibungen</span>
        <span class="block text-3xl font-bold my-1">{{ veranstaltung.unterveranstaltungen.length }}</span>
        <span class="text-sm text-gray-500 dark:text-gray-400">von Gliederungen und Crew</span>
      </RouterLink>
      <div class="card">
        <span class="text-gray-500 dark:text-gray-400">Bis Meldeschluss</span>
        <span class="block text-3xl font-bold my-1">{{ meldeschluss }}</span>
        <span class="text-sm text-gray-500 dark:text-gray-400">{{
          formatDateWith(veranstaltung.meldeschluss, dateFormat)
        }}</span>
      </div>
    </div>

    <div class="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
      <section class="card xl:col-span-2">
        <h2 class="text-lg font-semibold mb-4">Angaben zur Veranstaltung</h2>
        <InfoList :infos="infos" />
      </section>
      <section class="card">
        <h2 class="text-lg font-semibold mb-4">Belegung</h2>
        <CircularProgress
          :progress="belegungInProzent(veranstaltung.anzahlAnmeldungen, veranstaltung.maxTeilnehmende)"
        />
        <p class="text-center mt-4 mb-0">
          <b>{{ veranstaltung.anzahlAnmeldungen }}</b> von <b>{{ veranstaltung.maxTeilnehmende }}</b> Plätzen belegt
        </p>
      </section>
    </div>
  </template>
</template>
