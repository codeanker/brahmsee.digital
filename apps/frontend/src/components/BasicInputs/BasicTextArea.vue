<script setup lang="ts">
import useValidationModel from '../../composables/useValidationModel'

import BasicFormGroup from './components/BasicFormGroup.vue'
import { type BasicInputDefaultProps } from './defaultProps'

const props = withDefaults(
  defineProps<
    BasicInputDefaultProps<string> & {
      maxlength?: number
      cols?: number
      rows?: number
    }
  >(),
  {
    cols: 3,
    rows: 3,
  }
)
const emit = defineEmits<{
  'update:modelValue': [string]
}>()
const { model, errorMessage, feldId } = useValidationModel(props, emit)
</script>

<template>
  <BasicFormGroup
    :id="feldId"
    :name="name"
    :label="label"
    :required="required"
    :error-message="errorMessage"
    :breite="breite"
    :hinweis="hinweis"
  >
    <textarea
      :id="feldId"
      v-model="model"
      :name="id || name || label"
      :cols="cols"
      :rows="rows"
      :placeholder="placeholder || label || name"
      :maxlength="maxlength"
      :rules="rules"
    />
  </BasicFormGroup>
</template>
