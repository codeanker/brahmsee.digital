<script setup lang="ts">
import { apiClient } from '@/api'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'

defineProps<{ required?: boolean }>()

const gliederung = defineModel<{ id: string; name: string } | null>({ required: true })

async function suchen(name: string) {
  return apiClient.gliederung.publicList.query({ filter: { name }, pagination: { take: 100, skip: 0 }, orderBy: [] })
}
</script>

<template>
  <BasicTypeahead
    v-model="gliederung"
    :query="suchen"
    :input-formatter="(result) => result?.name"
    :result-formatter="(result) => result.name"
    strict
    :required="required"
    label="Gliederung"
    placeholder="Gliederung eingeben"
  />
</template>
