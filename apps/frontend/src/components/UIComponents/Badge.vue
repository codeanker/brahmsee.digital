<script setup lang="ts">
import { useSlots } from 'vue'

import { type StatusColors } from '@/helpers/getAccountStatusColors'

withDefaults(
  defineProps<{
    color?: StatusColors
    text?: string
  }>(),
  {
    color: 'muted',
  }
)

const colors: Record<StatusColors, string> = {
  muted: 'bg-gray-50 text-gray-600 ring-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700',
  primary: 'bg-primary-600 text-white ring-primary-500/10',
  secondary: 'bg-primary-50 text-primary-800 ring-primary-200 dark:bg-primary-950 dark:text-primary-300 dark:ring-primary-800',
  warning: 'bg-yellow-50 text-yellow-800 ring-amber-200 dark:bg-yellow-950 dark:text-yellow-300 dark:ring-yellow-800',
  danger: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-950 dark:text-red-300 dark:ring-red-800',
}

const slots = useSlots()
const hasSlot = (name) => {
  return !!slots[name]
}
</script>

<template>
  <span
    v-if="text || hasSlot('default')"
    class="whitespace-nowrap inline-flex items-center rounded-md h-6 px-[9px] text-sm font-medium ring-1 ring-inset"
    :class="[colors[color]]"
  >
    <slot>{{ text }}</slot>
  </span>
</template>
