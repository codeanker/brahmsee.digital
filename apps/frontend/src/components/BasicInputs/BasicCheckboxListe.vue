<script setup lang="ts">
import { computed } from 'vue'

import useValidationModel from '@/composables/useValidationModel'
import BasicValidationFeedback from './components/BasicValidationFeedback.vue'

/** Mehrere Antworten auf eine Frage, je Option ein Kästchen */
const props = defineProps<{
  modelValue: string[] | undefined
  label: string
  options: string[]
  required?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [string[]] }>()

const regeln = computed(() =>
  props.required ? [(value: unknown) => (Array.isArray(value) && value.length > 0) || `Wähle bei ${props.label} etwas aus`] : []
)
const { errorMessage, feldId } = useValidationModel(
  {
    get modelValue() {
      return props.modelValue
    },
    get rules() {
      return regeln.value
    },
    label: props.label,
  },
  () => undefined
)

const gewaehlt = (option: string) => props.modelValue?.includes(option) ?? false
const wechsle = (option: string) =>
  emit(
    'update:modelValue',
    props.options.filter((o) => (o === option ? !gewaehlt(o) : gewaehlt(o)))
  )
</script>

<template>
  <fieldset :data-error-scroll-anchor="feldId">
    <legend class="mb-1.5 font-medium">
      {{ label }}
      <span
        v-if="required"
        class="text-danger-600"
        >*</span
      >
    </legend>
    <label
      v-for="option in options"
      :key="option"
      class="flex items-center gap-2.5 py-1.5"
    >
      <input
        type="checkbox"
        :checked="gewaehlt(option)"
        @change="wechsle(option)"
      />
      {{ option }}
    </label>
    <BasicValidationFeedback :error-message="errorMessage" />
  </fieldset>
</template>
