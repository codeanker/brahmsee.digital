<script setup lang="ts">
import { ChevronUpDownIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { useRoute } from 'vue-router'

import CustomFieldsTable from '@/components/CustomFields/CustomFieldsTable.vue'
import Button from '@/components/UIComponents/Button.vue'

const route = useRoute()
</script>

<template>
  <div class="flex flex-col md:flex-row justify-between gap-4 mb-6">
    <p class="text-gray-500 dark:text-gray-400 max-w-2xl mb-0">
      Eigene Felder im Anmeldeformular. Sie gelten für alle Ausschreibungen dieser Veranstaltung.
    </p>
    <div class="flex flex-wrap items-start gap-2 shrink-0">
      <Button
        color="secondary"
        class="flex items-center"
        :to="{
          name: 'Veranstaltung Custom Fields sortieren',
          params: { veranstaltungId: route.params.veranstaltungId },
        }"
      >
        <ChevronUpDownIcon class="size-5" />
        <span>Reihenfolge ändern</span>
      </Button>
      <Button
        class="flex items-center"
        :to="{ name: 'Verwaltung Custom Field erstellen', params: { veranstaltungId: route.params.veranstaltungId } }"
      >
        <PlusIcon class="size-5" />
        <span>Feld anlegen</span>
      </Button>
    </div>
  </div>
  <CustomFieldsTable
    :id="route.params.veranstaltungId as string"
    entity="veranstaltung"
  />
</template>
