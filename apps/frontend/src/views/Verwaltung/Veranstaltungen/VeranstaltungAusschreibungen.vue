<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'
import { useRoute } from 'vue-router'

import UnterveranstaltungenTable from '@/components/data/UnterveranstaltungenTable.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'

const { setTitle } = useRouteTitle()
setTitle('Ausschreibungen')

const route = useRoute()
</script>

<template>
  <PageHeader
    title="Ausschreibungen"
    description="Jede Gliederung meldet ihre Teilnehmenden über eine eigene Ausschreibung an."
  >
    <Button
      class="flex items-center"
      :to="{ name: 'UnterveranstaltungCreate', params: { veranstaltungId: route.params.veranstaltungId } }"
    >
      <PlusIcon class="size-5" />
      <span>Ausschreibung anlegen</span>
    </Button>
  </PageHeader>
  <UnterveranstaltungenTable
    :mode="{ entity: 'veranstaltung', veranstaltungId: route.params.veranstaltungId as string }"
  />
</template>
