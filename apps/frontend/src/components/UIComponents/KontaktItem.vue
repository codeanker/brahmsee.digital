<script setup lang="ts">
import { TrashIcon } from '@heroicons/vue/24/outline'
import { ref, watch } from 'vue'

import BasicCheckbox from '../BasicInputs/BasicCheckbox.vue'
import BasicInputPhoneNumber from '../BasicInputs/BasicInputPhoneNumber.vue'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import type { TKontaktSchema } from '@codeanker/api'

const props = defineProps<{
  modelValue: Partial<TKontaktSchema>
  showRemoveOption?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [Partial<TKontaktSchema>]
  remove: []
}>()

const kontakt = ref(props.modelValue)

watch(
  kontakt,
  (newVal) => {
    emit('update:modelValue', newVal)
  },
  {
    deep: true,
  }
)
</script>

<template>
  <!-- eslint-disable vue/no-mutating-props -->
  <div class="grid grid-flow-row lg:grid-cols-2 gap-5">
    <BasicInput
      v-model="kontakt.firstname"
      label="Vorname"
      placeholder="Vorname eingeben"
      required
    />
    <BasicInput
      v-model="kontakt.lastname"
      label="Nachname"
      placeholder="Nachname eingeben"
      required
    />
    <BasicInputPhoneNumber
      v-model="kontakt.telefon"
      label="Mobiltelefonnummer"
      placeholder="Mobiltelefonnummer eingeben"
      required
    />
    <div class="flex flex-wrap items-center justify-between gap-3 lg:col-span-2">
      <BasicCheckbox
        v-model="kontakt.istErziehungsberechtigt"
        label="Erziehungsberechtigt?"
      />
      <button
        v-if="showRemoveOption"
        type="button"
        class="flex items-center text-sm text-red-700 hover:underline dark:text-red-400"
        @click="emit('remove')"
      >
        <TrashIcon class="h-5 mr-2" />
        Entfernen
      </button>
    </div>
  </div>
</template>
