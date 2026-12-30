<script setup lang="ts">
import { useFeldId } from '../../composables/useFeldId'
import useValidationModel from '../../composables/useValidationModel'

import BasicFormGroup from './components/BasicFormGroup.vue'
import { type BasicInputDefaultProps } from './defaultProps'

const props = withDefaults(
  defineProps<
    BasicInputDefaultProps<string> & {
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
const { model, errorMessage } = useValidationModel(props, emit)
const feldId = useFeldId(props)
</script>

<template>
  <BasicFormGroup
    :id="feldId"
    :name="name"
    :label="label"
    :required="required"
    :error-message="errorMessage"
  >
    <textarea
      :id="feldId"
      v-model="model"
      :name="id || name || label"
      :cols="cols"
      :rows="rows"
      :placeholder="placeholder || label || name"
      :rules="rules"
    />
  </BasicFormGroup>
</template>
