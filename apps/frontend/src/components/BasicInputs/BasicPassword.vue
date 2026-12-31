<script setup lang="ts">
// import { faEye, faEyeSlash } from '@fortawesome/pro-duotone-svg-icons'
// import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { EyeIcon, EyeSlashIcon } from '@heroicons/vue/24/outline'
import { useVModel } from '@vueuse/core'
import { ref } from 'vue'

import { useFeldId } from '../../composables/useFeldId'
import useValidationModel from '../../composables/useValidationModel'

import BasicFormGroup from './components/BasicFormGroup.vue'
import { type BasicInputDefaultProps } from './defaultProps'

const props = defineProps<
  BasicInputDefaultProps<string> & {
    disableValidation?: boolean
  }
>()
const emit = defineEmits<{
  'update:modelValue': [string | undefined]
  focus: []
  blur: []
}>()

const passwordVisible = ref(false)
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
    :breite="breite"
    :hinweis="hinweis"
    class="dark:text-gray-200"
  >
    <div class="align-items-center flex">
      <input
        :id="feldId"
        v-model="model"
        :name="id || name || label"
        :type="passwordVisible ? 'text' : 'password'"
        :placeholder="placeholder || label || name"
        class="rounded-r-none"
        :disabled="disabled"
        @focus="emit('focus')"
        @blur="emit('blur')"
      />
      <div class="flex-shrink-0">
        <button
          type="button"
          class="passwort-zeigen p-2 rounded-md rounded-l-none border border-solid border-gray-100 bg-gray-100 dark:bg-slate-900 dark:border-gray-800"
          :aria-label="passwordVisible ? 'Passwort verbergen' : 'Passwort anzeigen'"
          @click="passwordVisible = !passwordVisible"
        >
          <EyeSlashIcon
            v-if="passwordVisible"
            class="w-6 h-6 stroke-primary-700"
          />
          <EyeIcon
            v-else
            class="w-6 h-6 stroke-primary-700"
          />
        </button>
      </div>
    </div>
  </BasicFormGroup>
</template>
