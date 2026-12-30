<script setup lang="ts">
import { useVModel } from '@vueuse/core'
import type { InputTypeHTMLAttribute } from 'vue'

import { useFeldId } from '../../composables/useFeldId'
import useValidationModel from '../../composables/useValidationModel'

import BasicFormGroup from './components/BasicFormGroup.vue'
import { type BasicInputDefaultProps } from './defaultProps'

const props = withDefaults(
  defineProps<
    BasicInputDefaultProps<string> & {
      type?: InputTypeHTMLAttribute
      maxlength?: number
      autocapitalize?: 'off' | 'on' | 'words' | 'characters'
      inputClass?: string
      disableValidation?: boolean
    }
  >(),
  {
    type: 'text',
    autocapitalize: 'off',
    inputClass: '',
    disableValidation: false,
  }
)
const emit = defineEmits<{
  'update:modelValue': [string | undefined]
  focus: []
  blur: []
}>()
const { model, errorMessage, feldId } = props.disableValidation
  ? {
      model: useVModel(props, 'modelValue', emit),
      errorMessage: undefined,
      feldId: useFeldId(props),
    }
  : useValidationModel(props, emit)
</script>

<template>
  <BasicFormGroup
    :id="feldId"
    :name="name"
    :label="label"
    :required="required"
    :error-message="errorMessage"
    class="dark:text-gray-200"
    :class="{ 'kurzes-feld': type !== 'text' }"
  >
    <div class="align-items-center flex">
      <input
        :id="feldId"
        v-model="model"
        :name="id || name || label"
        :type="type"
        :autocapitalize="autocapitalize"
        :placeholder="placeholder || label || name"
        :maxlength="maxlength"
        :class="[{ 'rounded-r-none': $slots.append }, inputClass]"
        :disabled="disabled"
        @focus="emit('focus')"
        @blur="emit('blur')"
      />
      <div class="flex-shrink-0">
        <slot name="append" />
      </div>
    </div>
  </BasicFormGroup>
</template>
