<script setup lang="ts">
import BasicValidationFeedback from './BasicValidationFeedback.vue'

import type { RequiredRulesParams } from '@codeanker/validation/rules'
import type { Feldbreite } from '../defaultProps'

withDefaults(
  defineProps<{
    id?: string
    label?: string
    name?: string
    required?: RequiredRulesParams
    errorMessage?: string
    breite?: Feldbreite
    hinweis?: string
  }>(),
  {
    id: '',
    label: '',
    name: '',
    errorMessage: undefined,
    breite: undefined,
    hinweis: undefined,
  }
)
</script>

<template>
  <div :data-breite="breite">
    <label
      v-if="label"
      class="mb-1.5 block font-medium"
      :for="id || name || label"
      >{{ label }}
      <span
        v-if="required"
        class="text-danger-600"
        >*</span
      >
    </label>
    <slot />
    <p
      v-if="hinweis"
      class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400"
    >
      {{ hinweis }}
    </p>
    <BasicValidationFeedback :error-message="errorMessage" />
  </div>
</template>
