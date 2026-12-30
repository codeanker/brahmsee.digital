<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import AnmeldeLinkErstellen from '@/components/data/AnmeldeLinkErstellen.vue'
import AnmeldeLinkTable from '@/components/data/AnmeldeLinkTable.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'

const route = useRoute()
const veranstaltungId = computed(() => route.params.veranstaltungId as string)
const { veranstaltung, darfHier } = useAktiveVeranstaltung()

const erstellenOffen = ref(false)
</script>

<template>
  <PageHeader
    title="Anmeldelinks"
    description="Mit einem Anmeldelink kann sich eine Person auch nach dem Meldeschluss oder bei voller Ausschreibung anmelden. Bestätigen musst du die Anmeldung trotzdem."
  >
    <Button
      v-if="darfHier('einstellungen.bearbeiten')"
      class="flex items-center"
      @click="erstellenOffen = true"
    >
      <PlusIcon class="size-5" />
      <span>Anmeldelink erstellen</span>
    </Button>
  </PageHeader>
  <AnmeldeLinkTable :filter="{ type: 'veranstaltung', veranstaltungId }" />
  <AnmeldeLinkErstellen
    v-model:open="erstellenOffen"
    :veranstaltung-id="veranstaltungId"
    :hostname="veranstaltung?.hostname?.hostname"
  />
</template>
