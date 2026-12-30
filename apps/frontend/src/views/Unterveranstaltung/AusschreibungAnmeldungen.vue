<script setup lang="ts">
import AnmeldungenTable from '@/components/data/AnmeldungenTable.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'

const { id } = useAusschreibung()
</script>

<template>
  <AnmeldungenTable :filter="{ type: 'unterveranstaltung', unterveranstaltungId: id }" />
</template>
