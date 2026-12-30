<script setup lang="ts">
import BasicValidationFeedback from '@/components/BasicInputs/components/BasicValidationFeedback.vue'
import type { BasicInputDefaultProps } from '@/components/BasicInputs/defaultProps'
import useValidationModel from '@/composables/useValidationModel'
import { EssgewohnheitMapping, getEnumOptions } from '@codeanker/api'
import { essgewohnheitIcons, type Essgewohnheit } from './essgewohnheitIcons'

const props = defineProps<BasicInputDefaultProps<Essgewohnheit | null>>()
const emit = defineEmits<{ 'update:modelValue': [Essgewohnheit | null | undefined] }>()
const { model, errorMessage, feldId } = useValidationModel(props, emit)
</script>

<template>
  <fieldset :data-error-scroll-anchor="feldId">
    <legend class="sr-only">{{ label }}</legend>
    <div class="grid gap-2.5 sm:grid-cols-3">
      <label
        v-for="{ value, label: name } in getEnumOptions(EssgewohnheitMapping)"
        :key="value"
        class="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[10px] px-3.5 text-[16px] ring-inset focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary-700"
        :class="
          model === value
            ? 'bg-primary-50 font-semibold ring-2 ring-primary-700 dark:bg-primary-950 dark:ring-primary-500'
            : 'ring-1 ring-slate-300 dark:ring-gray-700'
        "
      >
        <input
          v-model="model"
          type="radio"
          class="radio m-0 size-5"
          :name="feldId"
          :value="value"
        />
        <img
          :src="essgewohnheitIcons[value]"
          alt=""
          class="size-6 dark:invert"
        />
        {{ name }}
      </label>
    </div>
    <BasicValidationFeedback :error-message="errorMessage" />
  </fieldset>
</template>
