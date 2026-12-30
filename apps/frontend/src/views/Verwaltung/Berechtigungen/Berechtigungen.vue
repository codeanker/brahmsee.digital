<script setup lang="ts">
import { InboxIcon, PlusIcon, ShieldCheckIcon, TableCellsIcon, UsersIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import RolleVergeben from '@/components/rollen/RolleVergeben.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useZugriffsanfragen } from '@/composables/useZugriffsanfragen'
import RolleAnlegen from './RolleAnlegen.vue'

const { setTitle } = useRouteTitle()
setTitle('Berechtigungen')

const { data: anfragen } = useZugriffsanfragen()
const tabs = computed(() => [
  { name: 'Personen', icon: UsersIcon, to: { name: 'Berechtigungen Personen' } },
  { name: 'Rollen', icon: ShieldCheckIcon, to: { name: 'Berechtigungen Rollen' } },
  { name: 'Vergleich', icon: TableCellsIcon, to: { name: 'Berechtigungen Vergleich' } },
  {
    name: anfragen.value?.length ? `Anfragen (${anfragen.value.length})` : 'Anfragen',
    icon: InboxIcon,
    to: { name: 'Berechtigungen Anfragen' },
  },
])

const seiten: Record<string, { text: string; blende?: 'vergeben' | 'anlegen' }> = {
  'Berechtigungen Personen': { text: 'Wer hat welche Rolle, und wofür gilt sie?', blende: 'vergeben' },
  'Berechtigungen Rollen': {
    text: 'Eine Rolle bündelt Rechte. Personen bekommen eine oder mehrere Rollen.',
    blende: 'anlegen',
  },
  'Berechtigungen Vergleich': { text: 'Wer darf was? Alle Rollen nebeneinander.', blende: 'anlegen' },
  'Berechtigungen Anfragen': { text: 'Diese Personen möchten eine Gliederung verwalten.' },
}
const route = useRoute()
const seite = computed(() => seiten[String(route.name)])
const offen = ref<'vergeben' | 'anlegen'>()
</script>

<template>
  <PageHeader
    title="Berechtigungen"
    :description="seite?.text"
  >
    <Button
      v-if="seite?.blende"
      class="flex items-center"
      @click="offen = seite.blende"
    >
      <PlusIcon class="size-5" />
      <span>{{ seite.blende === 'vergeben' ? 'Rolle vergeben' : 'Rolle anlegen' }}</span>
    </Button>
  </PageHeader>
  <RouteTabs :tabs="tabs" />
  <RouterView />

  <RolleVergeben
    v-if="offen === 'vergeben'"
    @close="offen = undefined"
  />
  <RolleAnlegen
    v-if="offen === 'anlegen'"
    @close="offen = undefined"
  />
</template>
