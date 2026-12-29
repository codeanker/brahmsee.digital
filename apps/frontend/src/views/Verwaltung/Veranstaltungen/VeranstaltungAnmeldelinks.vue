<script setup lang="ts">
import { useRoute } from 'vue-router'

import AnmeldeLinkTable from '@/components/data/AnmeldeLinkTable.vue'

const route = useRoute()
</script>

<template>
  <p class="text-gray-500 dark:text-gray-400 max-w-3xl mb-6">
    Mit einem Anmeldelink können sich Personen auch nach dem Meldeschluss anmelden oder wenn alle Plätze belegt sind. Du
    musst die Anmeldung trotzdem bestätigen. Neue Links legst du in der jeweiligen Ausschreibung an.
  </p>
  <AnmeldeLinkTable :filter="{ type: 'veranstaltung', veranstaltungId: route.params.veranstaltungId as string }" />
</template>
