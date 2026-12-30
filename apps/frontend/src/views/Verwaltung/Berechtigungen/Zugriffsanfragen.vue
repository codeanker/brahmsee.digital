<script setup lang="ts">
import Loading from '@/components/UIComponents/Loading.vue'
import { useZugriffsanfragen } from '@/composables/useZugriffsanfragen'
import AnfrageKarte from './AnfrageKarte.vue'

const { data: anfragen } = useZugriffsanfragen()
</script>

<template>
  <Loading
    v-if="!anfragen"
    color="primary"
  />
  <ul
    v-else-if="anfragen.length > 0"
    class="flex flex-col gap-3"
  >
    <AnfrageKarte
      v-for="anfrage in anfragen"
      :key="anfrage.id"
      :anfrage="anfrage"
      mit-rolle
    />
  </ul>
  <p
    v-else
    class="mb-0 text-slate-600 dark:text-gray-400"
  >
    Zurzeit gibt es keine offene Anfrage.
  </p>
</template>
