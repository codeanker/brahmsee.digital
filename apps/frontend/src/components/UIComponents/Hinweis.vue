<script setup lang="ts">
import { CheckCircleIcon, ExclamationTriangleIcon } from '@heroicons/vue/24/outline'

/** Kasten für etwas, das über einer Liste oder einem Formular auffallen soll */
defineProps<{ art: 'gut' | 'warnung' }>()
</script>

<template>
  <div
    class="flex items-start gap-3 rounded-xl border px-4 py-3.5"
    :class="
      art === 'gut'
        ? 'border-primary-200 bg-primary-50 dark:border-primary-800 dark:bg-primary-950'
        : 'border-yellow-300 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950'
    "
    role="status"
  >
    <component
      :is="art === 'gut' ? CheckCircleIcon : ExclamationTriangleIcon"
      class="size-5 shrink-0"
      :class="art === 'gut' ? 'text-primary-800 dark:text-primary-300' : 'text-yellow-800 dark:text-yellow-300'"
      aria-hidden="true"
    />
    <div class="min-w-0 grow"><slot /></div>
  </div>
</template>
