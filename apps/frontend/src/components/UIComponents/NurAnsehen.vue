<script setup lang="ts">
import { EyeIcon } from '@heroicons/vue/24/outline'

/** Sperrt alle Eingaben darin, wenn die Rolle nur zum Ansehen reicht. Links bleiben benutzbar. */
defineProps<{ gesperrt: boolean }>()
</script>

<template>
  <p
    v-if="gesperrt"
    class="mb-5 flex items-center gap-3 rounded-xl border border-gray-200 bg-slate-50 px-4 py-3 dark:border-gray-700 dark:bg-slate-900"
  >
    <EyeIcon
      class="size-5 shrink-0"
      aria-hidden="true"
    />
    Mit deiner Rolle kannst du das hier ansehen, aber nicht ändern.
  </p>
  <fieldset
    :disabled="gesperrt"
    class="min-w-0"
    :class="{ '[&_[contenteditable]]:pointer-events-none': gesperrt }"
  >
    <slot />
  </fieldset>
</template>
