<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'
import { ref } from 'vue'

import AnmeldeLinkErstellen from '@/components/data/AnmeldeLinkErstellen.vue'
import AnmeldeLinkTable from '@/components/data/AnmeldeLinkTable.vue'
import Button from '@/components/UIComponents/Button.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'

const { id, ausschreibung } = useAusschreibung()

const erstellenOffen = ref(false)
</script>

<template>
  <div class="flex flex-col md:flex-row justify-between gap-4 mb-6">
    <p class="text-gray-500 dark:text-gray-400 max-w-2xl mb-0">
      Mit einem Anmeldelink kann sich eine Person auch nach dem Meldeschluss oder bei voller Ausschreibung anmelden.
    </p>
    <Button
      class="flex items-center shrink-0 self-start"
      @click="erstellenOffen = true"
    >
      <PlusIcon class="size-5" />
      <span>Anmeldelink erstellen</span>
    </Button>
  </div>
  <AnmeldeLinkTable :filter="{ type: 'unterveranstaltung', unterveranstaltungId: id }" />
  <AnmeldeLinkErstellen
    v-if="ausschreibung"
    v-model:open="erstellenOffen"
    :veranstaltung-id="ausschreibung.veranstaltung.id"
    :hostname="ausschreibung.veranstaltung.hostname?.hostname"
    :unterveranstaltung-id="id"
  />
</template>
