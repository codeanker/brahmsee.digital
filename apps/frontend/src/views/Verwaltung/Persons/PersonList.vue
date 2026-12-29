<script setup lang="ts">
import PersonTable from '@/components/data/PersonTable.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { PlusIcon } from '@heroicons/vue/24/outline'

import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'

const { setTitle } = useRouteTitle()
setTitle('Personen')
</script>

<template>
  <PageHeader
    title="Personen"
    description="Alle Personen, die sich angemeldet haben oder einen Account besitzen."
  >
    <Button
      class="flex items-center"
      :to="{ name: 'Verwaltung Person erstellen' }"
    >
      <PlusIcon class="size-5" />
      <span>Person anlegen</span>
    </Button>
  </PageHeader>

  <div class="grid-rows[1fr, 50px] grid flex-grow">
    <PersonTable />
  </div>
</template>
