<script setup lang="ts">
import { CheckIcon } from '@heroicons/vue/24/outline'

import Button from './Button.vue'

defineProps<{
  dirty: boolean
  saving?: boolean
}>()

const emit = defineEmits<{ discard: [] }>()
</script>

<template>
  <!-- Bleibt am unteren Rand stehen, damit man auf langen Seiten nicht suchen muss -->
  <div
    v-if="dirty"
    class="sticky bottom-0 z-10 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary-200 bg-primary-50 px-5 py-3.5 dark:border-primary-800 dark:bg-primary-950"
    role="status"
  >
    <span class="flex items-center gap-2.5 font-semibold">
      <span
        class="size-2.5 rounded-full bg-red-700 dark:bg-red-400"
        aria-hidden="true"
      />
      Änderungen noch nicht gespeichert
    </span>
    <div class="flex gap-2">
      <Button
        color="outline"
        @click="emit('discard')"
        >Verwerfen</Button
      >
      <Button
        type="submit"
        class="flex items-center"
        :disabled="saving"
      >
        <CheckIcon class="size-5" />
        <span>Speichern</span>
      </Button>
    </div>
  </div>
</template>
