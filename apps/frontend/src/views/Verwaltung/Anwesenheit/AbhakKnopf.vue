<script setup lang="ts">
import { CheckIcon } from '@heroicons/vue/24/outline'

defineProps<{
  da: boolean
  name: string
  gross?: boolean
  disabled?: boolean
}>()

defineEmits<{ toggle: [] }>()
</script>

<template>
  <button
    type="button"
    role="checkbox"
    :aria-checked="da"
    :disabled="disabled"
    :aria-label="`${name} ist da`"
    class="flex shrink-0 items-center justify-center rounded-xl border-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-dark-primary"
    :class="[
      gross ? 'size-11' : 'size-9',
      da
        ? 'border-primary-700 bg-primary-700 text-white'
        : 'border-slate-400 bg-white enabled:hover:border-primary-700 dark:border-gray-500 dark:bg-transparent',
    ]"
    @click.stop="$emit('toggle')"
  >
    <CheckIcon
      v-if="da"
      class="size-6 stroke-2"
      aria-hidden="true"
    />
  </button>
</template>
