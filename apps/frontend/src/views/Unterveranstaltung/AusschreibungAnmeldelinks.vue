<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'
import { computed, useTemplateRef } from 'vue'

import AnmeldeLinkTable from '@/components/data/AnmeldeLinkTable.vue'
import AnmeldeLinkCreateModal from '@/components/UIComponents/AnmeldeLinkCreateModal.vue'
import Button from '@/components/UIComponents/Button.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'

const { id, ausschreibung } = useAusschreibung()

const createModal = useTemplateRef('createModal')

const anmeldungUrl = computed(() => {
  const hostname = ausschreibung.value?.veranstaltung.hostname?.hostname ?? ''
  return `https://${hostname}/ausschreibung/${id.value}/anmeldung`
})
</script>

<template>
  <div class="flex flex-col md:flex-row justify-between gap-4 mb-6">
    <p class="text-gray-500 dark:text-gray-400 max-w-2xl mb-0">
      Mit einem Anmeldelink kann sich eine Person auch nach dem Meldeschluss oder bei voller Ausschreibung anmelden.
    </p>
    <Button
      class="flex items-center shrink-0 self-start"
      @click="createModal?.open()"
    >
      <PlusIcon class="size-5" />
      <span>Anmeldelink erstellen</span>
    </Button>
  </div>
  <AnmeldeLinkTable :filter="{ type: 'unterveranstaltung', unterveranstaltungId: id }" />
  <AnmeldeLinkCreateModal
    v-if="ausschreibung"
    ref="createModal"
    :veranstaltung="`${ausschreibung.veranstaltung.name} (${ausschreibung.gliederung.name})`"
    :unterveranstaltung-id="id"
    :url="anmeldungUrl"
  />
</template>
