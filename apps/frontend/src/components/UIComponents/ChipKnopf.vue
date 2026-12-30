<script setup lang="ts">
import { CheckIcon } from '@heroicons/vue/24/outline'

/** Runde Auswahl, z.B. für Unverträglichkeiten. Ob eine oder mehrere gelten, entscheidet die Seite. */
defineProps<{ aktiv: boolean }>()
</script>

<template>
  <button
    type="button"
    :aria-pressed="aktiv"
    class="inline-flex h-10 items-center gap-[7px] rounded-full border px-[15px] font-medium transition-colors"
    :class="
      aktiv
        ? 'border-primary-700 bg-primary-100 text-primary-800 dark:border-primary-600 dark:bg-primary-950 dark:text-primary-300'
        : 'border-gray-200 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800'
    "
  >
    <CheckIcon
      v-if="aktiv"
      class="size-4"
      aria-hidden="true"
    />
    <slot />
  </button>
</template>
