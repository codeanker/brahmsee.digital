<script setup lang="ts">
import { ArrowDownTrayIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import AnmeldungenTable from '@/components/data/AnmeldungenTable.vue'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import type { AnmeldungScope } from '@/composables/useAnmeldung'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useAnmeldungenCount } from '@/composables/useAnmeldungenCount'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { anmeldungenFilter } from '@/helpers/anmeldungenFilter'

const { setTitle } = useRouteTitle()
setTitle('Anmeldungen')

const { darfHier } = useAktiveVeranstaltung()
const route = useRoute()
const router = useRouter()
const veranstaltungId = computed(() => route.params.veranstaltungId as string)
const filter = computed<AnmeldungScope>(() => ({ type: 'veranstaltung', veranstaltungId: veranstaltungId.value }))

const { data: counts } = useAnmeldungenCount(filter)
const { data: ausschreibungen } = useQuery({
  queryKey: ['unterveranstaltung', 'auswahl', veranstaltungId],
  queryFn: () => apiClient.veranstaltung.ausschreibungen.query({ veranstaltungId: veranstaltungId.value }),
})

const description = computed(() => {
  if (!counts.value || !ausschreibungen.value) return ' '
  const anmeldungen = Object.values(counts.value).reduce((sum, count) => sum + count, 0)
  const plaetze = ausschreibungen.value.reduce((sum, { maxTeilnehmende }) => sum + maxTeilnehmende, 0)
  return `${anmeldungen} Anmeldungen in ${ausschreibungen.value.length} Ausschreibungen, ${plaetze} Plätze`
})

// Angemeldet wird über das Formular der Ausschreibung, deshalb wird sie zuerst gewählt
const auswahl = computed(() =>
  (ausschreibungen.value ?? []).map(({ id, gliederung, beschreibung }) => ({
    name: beschreibung ? `${gliederung.name}, ${beschreibung}` : gliederung.name,
    href: router.resolve({ name: 'Public Anmeldung', params: { unterveranstaltungId: id } }).href,
  }))
)
</script>

<template>
  <PageHeader
    title="Anmeldungen"
    :description="description"
  >
    <Button
      v-if="darfHier('exporte.ansehen')"
      color="secondary"
      class="flex items-center"
      :to="{ name: 'Verwaltung Veranstaltung Exporte', params: { veranstaltungId } }"
    >
      <ArrowDownTrayIcon class="size-5" />
      <span>Exportieren</span>
    </Button>
    <ActionMenu
      v-if="auswahl.length > 0 && darfHier('anmeldungen.bearbeiten')"
      :items="auswahl"
    >
      <Button class="flex items-center">
        <PlusIcon class="size-5" />
        <span>Person anmelden</span>
      </Button>
    </ActionMenu>
  </PageHeader>
  <AnmeldungenTable
    :key="veranstaltungId"
    :filter="filter"
    :initial-filters="anmeldungenFilter(route.query)"
    show-stats
  />
</template>
