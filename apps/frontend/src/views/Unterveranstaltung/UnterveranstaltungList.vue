<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'

import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'

import UnterveranstaltungenTable from '@/components/data/UnterveranstaltungenTable.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'

const { setTitle } = useRouteTitle()

setTitle('Ausschreibungen')
</script>

<template>
  <PageHeader
    title="Ausschreibungen"
    description="Über eine Ausschreibung melden sich deine Teilnehmenden an."
  >
    <Button
      class="flex items-center"
      :to="{ name: 'UnterveranstaltungCreate' }"
    >
      <PlusIcon class="size-5" />
      <span>Ausschreibung anlegen</span>
    </Button>
  </PageHeader>
  <UnterveranstaltungenTable />
</template>
