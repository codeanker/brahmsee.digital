<script setup lang="ts">
import { ArrowDownTrayIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'

import AnmeldungenTable from '@/components/data/AnmeldungenTable.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { anmeldungenFilter } from '@/helpers/anmeldungenFilter'
import { mehrzahl } from '@/helpers/mehrzahl'

const route = useRoute()
const { id, verwaltend, darfHier, ausschreibung, summary } = useAusschreibung()
const { setTitle } = useRouteTitle()
watch(verwaltend, (value) => !value && setTitle('Anmeldungen'), { immediate: true })

const beschreibung = computed(() => {
  if (!ausschreibung.value || !summary.value) return ' '
  const { total, BESTAETIGT } = summary.value.anmeldungen
  return `${mehrzahl(total, 'Anmeldung', 'Anmeldungen')}, ${BESTAETIGT} von ${ausschreibung.value.maxTeilnehmende} Plätzen bestätigt`
})
</script>

<template>
  <PageHeader
    v-if="!verwaltend"
    title="Anmeldungen"
    :description="beschreibung"
  >
    <Button
      v-if="darfHier('exporte.ansehen')"
      color="secondary"
      class="flex items-center"
      :to="{ name: 'Ausschreibung Exporte' }"
    >
      <ArrowDownTrayIcon class="size-5" />
      <span>Exportieren</span>
    </Button>
    <Button
      v-if="ausschreibung?.veroeffentlicht && darfHier('anmeldungen.bearbeiten')"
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
    :show-stats="!verwaltend"
  />
</template>
