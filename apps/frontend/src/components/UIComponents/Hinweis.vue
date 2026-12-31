<script setup lang="ts">
import { CheckCircleIcon, ExclamationTriangleIcon, InformationCircleIcon } from '@heroicons/vue/24/outline'

/** Kasten für etwas, das über einer Liste oder einem Formular auffallen soll */
defineProps<{ art: 'gut' | 'warnung' | 'info' }>()

const arten = {
  gut: {
    symbol: CheckCircleIcon,
    kasten: 'border-primary-200 bg-primary-50 dark:border-primary-800 dark:bg-primary-950',
    farbe: 'text-primary-800 dark:text-primary-300',
  },
  warnung: {
    symbol: ExclamationTriangleIcon,
    kasten: 'border-yellow-300 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950',
    farbe: 'text-yellow-800 dark:text-yellow-300',
  },
  info: {
    symbol: InformationCircleIcon,
    kasten: 'border-gray-200 bg-slate-50 dark:border-gray-700 dark:bg-dark-secondary',
    farbe: 'text-primary-700 dark:text-primary-400',
  },
}
</script>

<template>
  <div
    class="flex items-start gap-3 rounded-xl border px-4 py-3.5"
    :class="arten[art].kasten"
    role="status"
  >
    <component
      :is="arten[art].symbol"
      class="size-5 shrink-0"
      :class="arten[art].farbe"
      aria-hidden="true"
    />
    <div class="min-w-0 grow"><slot /></div>
  </div>
</template>
