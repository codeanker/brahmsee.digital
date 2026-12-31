<script setup lang="ts">
import { Switch } from '@headlessui/vue'

import useValidationModel from '../../composables/useValidationModel'

import BasicValidationFeedback from './components/BasicValidationFeedback.vue'
import { type BasicInputDefaultProps } from './defaultProps'

const props = defineProps<
  BasicInputDefaultProps<boolean> & {
    /** Statt `label`, wenn die Beschriftung schon über der Spalte einer Tabelle steht */
    ariaLabel?: string
  }
>()
const emit = defineEmits<{
  'update:modelValue': [boolean]
}>()
const { model, errorMessage, feldId } = useValidationModel(props, emit)
</script>

<template>
  <div class="grid grid-cols-switch items-center gap-2 max-w-fit">
    <Switch
      :id="feldId"
      v-model="model"
      :name="id || name || label"
      :disabled="disabled"
      :aria-label="ariaLabel"
      :aria-describedby="hinweis ? `${feldId}-hinweis` : undefined"
      :class="[
        model ? 'bg-primary-700' : 'bg-gray-400 dark:bg-gray-600',
        { 'cursor-not-allowed opacity-60': disabled },
        'focus:ring-primary-600 relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2',
      ]"
    >
      <span
        v-if="label"
        class="sr-only"
        >{{ label }}</span
      >
      <span
        aria-hidden="true"
        :class="[
          model ? 'translate-x-5' : 'translate-x-0',
          'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out',
        ]"
      />
    </Switch>
    <div
      v-if="label"
      class="ml-2"
    >
      <label
        class="block select-none font-medium"
        :for="feldId"
      >
        <span>{{ label }}</span>
        <span
          v-if="required"
          class="text-danger-600"
        >
          *
        </span>
      </label>
      <span
        v-if="hinweis"
        :id="`${feldId}-hinweis`"
        class="block text-gray-600 dark:text-gray-400"
        >{{ hinweis }}</span
      >
    </div>
    <BasicValidationFeedback
      class="col-span-2"
      :error-message="errorMessage"
    />
  </div>
</template>
