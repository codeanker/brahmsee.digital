<script setup lang="ts">
import { useVModel } from '@vueuse/core'
import intlTelInput from 'intl-tel-input/intlTelInputWithUtils'
import { onMounted, onUnmounted, ref } from 'vue'

import { useFeldId } from '../../composables/useFeldId'
import useValidationModel from '../../composables/useValidationModel'

import BasicFormGroup from './components/BasicFormGroup.vue'
import { type BasicInputDefaultProps } from './defaultProps'

const props = withDefaults(
  defineProps<
    BasicInputDefaultProps<string> & {
      inputClass?: string
      disableValidation?: boolean
    }
  >(),
  {
    type: 'number',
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

let intl: any = null
const phone = ref()
onMounted(async () => {
  // await import('intl-tel-input/build/js/utils.js')
  intl = intlTelInput(phone.value, {
    separateDialCode: true,
    strictMode: true,
    initialCountry: 'de',
    autoPlaceholder: 'off',
    formatAsYouType: true,
  })
})

onUnmounted(() => {
  intl?.destroy()
})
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
    <div class="intl-tel-wrapper">
      <input
        :id="feldId"
        ref="phone"
        v-model="model"
        type="tel"
        :placeholder="placeholder || label || name"
        :class="inputClass"
        :name="id || name || label"
        :disabled="disabled"
      />
    </div>
    <template #label>
      <slot name="label" />
    </template>
  </BasicFormGroup>
</template>

<style lang="scss">
@import 'intl-tel-input/build/css/intlTelInput.css';
.intl-tel-wrapper {
  .iti {
    @apply block w-full;
    .form-control {
      @apply block w-full;
    }
  }
}
</style>
