<script setup lang="ts">
import { computed, ref } from 'vue'

import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useFinanzen } from './useFinanzen'

/** Wer das Geld zurückbekommt */
defineProps<{ text: string }>()
const personId = defineModel<string | undefined>({ required: true })

const { data: personen } = useFinanzen('personen', { nebenbei: true })
const person = computed(() => personen.value?.find(({ id }) => id === personId.value))
const optionen = computed(() => (personen.value ?? []).map(({ id, firstname, lastname }) => ({ value: id, label: `${firstname} ${lastname}` })))
const waehlt = ref(false)
</script>

<template>
  <div
    v-if="person && !waehlt"
    class="flex items-center gap-3 rounded-xl border border-gray-200 px-3.5 py-3 dark:border-gray-700"
  >
    <UserLogo
      :firstname="person.firstname"
      :lastname="person.lastname"
      css-classes="size-9"
    />
    <span class="min-w-0 grow">
      <span class="block font-medium">{{ person.firstname }} {{ person.lastname }}</span>
      <span class="block text-sm text-slate-600 dark:text-gray-400">{{ text }}</span>
    </span>
    <button
      type="button"
      class="font-medium text-primary-700 underline dark:text-primary-400"
      @click="waehlt = true"
    >
      Andere Person
    </button>
  </div>
  <BasicSelect
    v-else
    v-model="personId"
    label="Wer hat das Geld ausgelegt?"
    :options="optionen"
    required
    @update:model-value="waehlt = false"
  />
</template>
