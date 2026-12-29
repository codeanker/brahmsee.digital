<script setup lang="ts">
import { ArrowDownTrayIcon } from '@heroicons/vue/24/outline'
import { useRoute } from 'vue-router'

import AnmeldungenTable from '@/components/data/AnmeldungenTable.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'

const { setTitle } = useRouteTitle()
setTitle('Anmeldungen')

const route = useRoute()
</script>

<template>
  <PageHeader
    title="Anmeldungen"
    description="Alle Anmeldungen zu dieser Veranstaltung, aus allen Ausschreibungen."
  >
    <Button
      color="secondary"
      class="flex items-center"
      :to="{ name: 'Verwaltung Veranstaltung Exporte', params: { veranstaltungId: route.params.veranstaltungId } }"
    >
      <ArrowDownTrayIcon class="size-5" />
      <span>Exportieren</span>
    </Button>
  </PageHeader>
  <AnmeldungenTable
    :filter="{ type: 'veranstaltung', veranstaltungId: route.params.veranstaltungId as string }"
    show-stats
  />
</template>
