<script setup lang="ts">
import { ArrowDownTrayIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import AnmeldungenTable from '@/components/data/AnmeldungenTable.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { anmeldungenFilter } from '@/helpers/anmeldungenFilter'
import { mehrzahl } from '@/helpers/mehrzahl'

const route = useRoute()
const { id, isAdmin, ausschreibung, summary } = useAusschreibung()
const { setTitle } = useRouteTitle()
if (!isAdmin.value) setTitle('Anmeldungen')

const beschreibung = computed(() => {
  if (!ausschreibung.value || !summary.value) return ' '
  const { total, BESTAETIGT } = summary.value.anmeldungen
  return `${mehrzahl(total, 'Anmeldung', 'Anmeldungen')}, ${BESTAETIGT} von ${ausschreibung.value.maxTeilnehmende} Plätzen bestätigt`
})
</script>

<template>
  <PageHeader
    v-if="!isAdmin"
    title="Anmeldungen"
    :description="beschreibung"
  >
    <Button
      color="secondary"
      class="flex items-center"
      :to="{ name: 'Ausschreibung Exporte' }"
    >
      <ArrowDownTrayIcon class="size-5" />
      <span>Exportieren</span>
    </Button>
    <Button
      v-if="ausschreibung?.veroeffentlicht"
      class="flex items-center"
      :to="{ name: 'Public Anmeldung', params: { unterveranstaltungId: id } }"
    >
      <PlusIcon class="size-5" />
      <span>Person anmelden</span>
    </Button>
  </PageHeader>
  <AnmeldungenTable
    :key="id"
    :filter="{ type: 'unterveranstaltung', unterveranstaltungId: id }"
    :initial-filters="anmeldungenFilter(route.query)"
    :show-stats="!isAdmin"
  />
</template>
