<script setup lang="ts">
import { ChevronUpDownIcon, PlusIcon } from '@heroicons/vue/24/outline'

import CustomFieldsTable from '@/components/CustomFields/CustomFieldsTable.vue'
import Button from '@/components/UIComponents/Button.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'

const { id } = useAusschreibung()
</script>

<template>
  <div class="flex flex-col md:flex-row justify-between gap-4 mb-6">
    <p class="text-gray-500 dark:text-gray-400 max-w-2xl mb-0">
      Felder vom Landesverband gelten für alle Gliederungen und werden in den Einstellungen der Veranstaltung geändert.
    </p>
    <div class="flex flex-wrap items-start gap-2 shrink-0">
      <Button
        color="secondary"
        class="flex items-center"
        :to="{ name: 'Unterveranstaltung Custom Fields sortieren' }"
      >
        <ChevronUpDownIcon class="size-5" />
        <span>Reihenfolge ändern</span>
      </Button>
      <Button
        class="flex items-center"
        :to="{ name: 'Unterveranstaltung Custom Field erstellen' }"
      >
        <PlusIcon class="size-5" />
        <span>Eigenes Feld hinzufügen</span>
      </Button>
    </div>
  </div>
  <CustomFieldsTable
    :id="id"
    entity="unterveranstaltung"
  />
</template>
