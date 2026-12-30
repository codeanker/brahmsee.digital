<script setup lang="ts">
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'
import type { RouterOutput } from '@codeanker/api'

type Gliederung = RouterOutput['gliederung']['publicList'][number]

/** ID der gewählten Gliederung */
const model = defineModel<string>()

const gewaehlt = ref<Gliederung>()
const gliederung = computed({
  get: () => gewaehlt.value,
  set: (wert) => {
    gewaehlt.value = wert
    model.value = wert?.id
  },
})

const suchen = (name: string) =>
  apiClient.gliederung.publicList.query({ filter: { name }, orderBy: [], pagination: { take: 100, skip: 0 } })
</script>

<template>
  <BasicTypeahead
    v-model="gliederung"
    :query="suchen"
    :input-formatter="(result) => result?.name"
    :result-formatter="(result) => result.name"
    strict
    label="Gliederung"
    required
    placeholder="Gliederung suchen"
  />
</template>
