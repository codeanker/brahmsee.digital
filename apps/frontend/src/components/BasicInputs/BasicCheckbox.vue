<script setup lang="ts">
import BasicValidationFeedback from './components/BasicValidationFeedback.vue'
import { type BasicInputDefaultProps } from './defaultProps'

import { useFeldId } from '@/composables/useFeldId'
import useValidationModel from '@/composables/useValidationModel'

const props = defineProps<BasicInputDefaultProps<boolean>>()
const emit = defineEmits<{
  'update:modelValue': [boolean | undefined]
}>()
const { model, errorMessage } = useValidationModel(props, emit)
const feldId = useFeldId(props)
</script>

<template>
  <div>
    <div class="flex items-center">
      <input
        :id="feldId"
        v-model="model"
        :name="id || name || label"
        type="checkbox"
        class="checkbox"
        :disabled="disabled"
      />
      <div class="ml-2">
        <label
          v-if="label"
          :for="feldId"
        >
          {{ label }}
        </label>
        <slot />
      </div>
    </div>
    <BasicValidationFeedback :error-message="errorMessage" />
  </div>
</template>
