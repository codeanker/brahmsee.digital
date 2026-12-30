<script setup lang="ts">
import FilesListAndUpload from '@/components/FilesListAndUpload.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'

const { id } = useAusschreibung()
</script>

<template>
  <FilesListAndUpload
    :entity-id="id"
    entity-type="unterveranstaltung"
  />
</template>
