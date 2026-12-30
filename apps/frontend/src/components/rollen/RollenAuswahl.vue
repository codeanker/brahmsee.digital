<script setup lang="ts">
import { computed } from 'vue'

import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import type { RouterOutput } from '@codeanker/api'

const { rollen } = defineProps<{ rollen: RouterOutput['rolle']['vergebbar'] | undefined }>()
const model = defineModel<string>()

const gewaehlt = computed(() => rollen?.find(({ id }) => id === model.value))
</script>

<template>
  <div>
    <BasicSelect
      v-model="model"
      label="Rolle"
      required
      :options="(rollen ?? []).map(({ id, name }) => ({ value: id, label: name }))"
    />
    <p
      v-if="gewaehlt?.beschreibung"
      class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400"
    >
      {{ gewaehlt.beschreibung }}
    </p>
  </div>
</template>
