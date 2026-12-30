<script setup lang="ts">
import useValidationModel from '../../composables/useValidationModel'

import BasicValidationFeedback from './components/BasicValidationFeedback.vue'
import { type BasicInputDefaultProps } from './defaultProps'

const props = defineProps<
  BasicInputDefaultProps<string | number | boolean> & {
    options: {
      id?: string
      label: string
      value: string | boolean | number
    }[]
  }
>()
const emit = defineEmits<{
  'update:modelValue': [eventArgs: string | number | boolean | undefined]
}>()
const { model, errorMessage, feldId } = useValidationModel(props, emit)
</script>

<template>
  <div
    role="radiogroup"
    :data-error-scroll-anchor="feldId"
    :aria-labelledby="label ? feldId : undefined"
  >
    <span
      v-if="label"
      :id="feldId"
      class="font-medium"
      >{{ label }}
      <span
        v-if="required"
        class="text-danger-600"
        >*</span
      ></span
    >
    <div
      v-for="option in options"
      :key="option.id || option.label"
      class="flex items-center"
    >
      <input
        :id="option.id || `${feldId}-${option.value}`"
        v-model="model"
        type="radio"
        class="radio"
        :name="name"
        :value="option.value"
        :disabled="disabled"
      />
      <label
        class="ml-2"
        :for="option.id || `${feldId}-${option.value}`"
      >
        {{ option.label }}
      </label>
    </div>
    <BasicValidationFeedback :error-message="errorMessage" />
  </div>
</template>
