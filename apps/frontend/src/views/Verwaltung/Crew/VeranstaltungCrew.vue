<script setup lang="ts">
import { CakeIcon, CalendarDaysIcon, HomeModernIcon, IdentificationIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import Button from '@/components/UIComponents/Button.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { exportLink } from '@/helpers/exportLink'
import PersonHinzufuegen from './PersonHinzufuegen.vue'
import { useCrew } from './useCrew'

const { setTitle } = useRouteTitle()
setTitle('Crew')

const route = useRoute()
const { crew, veranstaltungId, bearbeitbar } = useCrew()

const reiter = [
  {
    name: 'Übernachtung',
    icon: CalendarDaysIcon,
    to: { name: 'Crew Übernachtung' },
    beschreibung: 'Trage für jede Person ein, von wann bis wann sie übernachtet. Der Zeitraum kommt aus der Crew-Anmeldung.',
  },
  {
    name: 'Betten',
    icon: HomeModernIcon,
    to: { name: 'Crew Betten' },
    beschreibung: 'Ein Bett lässt sich nacheinander an mehrere Personen vergeben, wenn sich die Nächte nicht überschneiden.',
  },
  {
    name: 'Mahlzeiten',
    icon: CakeIcon,
    to: { name: 'Crew Mahlzeiten' },
    beschreibung: 'Die Summen gehen in die Auswertung für die Küche ein.',
  },
  {
    name: 'Angaben',
    icon: IdentificationIcon,
    to: { name: 'Crew Angaben' },
    beschreibung: 'Diese Angaben kommen aus den Feldern der Crew-Anmeldung.',
  },
]
const beschreibung = computed(() => reiter.find(({ to }) => to.name === route.name)?.beschreibung)

const spalten = computed(() =>
  JSON.stringify([veranstaltungId.value, crew.value?.naechte, crew.value?.felder.map(({ id, name }) => [id, name])])
)

const neu = ref(false)
</script>

<template>
  <PageHeader
    title="Crew"
    :description="beschreibung"
  >
    <ExportKnopf :href="exportLink('sheet/crew', { veranstaltungId })" />
    <Button
      v-if="bearbeitbar && crew && crew.ausschreibungen.length > 0"
      class="flex items-center"
      @click="neu = true"
    >
      <PlusIcon class="size-5" />
      <span>Person hinzufügen</span>
    </Button>
  </PageHeader>
  <RouteTabs :tabs="reiter" />

  <Loading v-if="!crew" />
  <p v-else-if="crew.ausschreibungen.length === 0">
    Die Crew meldet sich über eine eigene Ausschreibung an. Lege unter
    <RouterLink
      :to="{ name: 'Verwaltung Veranstaltung Ausschreibungen', params: { veranstaltungId } }"
      class="font-medium text-primary-700 underline dark:text-primary-400"
      >Ausschreibungen</RouterLink
    >
    eine für die Crew an.
  </p>
  <!-- Nächte und Felder sind Spalten. Ändern sie sich, entstehen die Tabellen neu. -->
  <RouterView
    v-else
    :key="spalten"
    :plan="crew"
  />
  <PersonHinzufuegen
    v-if="neu && crew"
    :crew="crew"
    @close="neu = false"
  />
</template>
