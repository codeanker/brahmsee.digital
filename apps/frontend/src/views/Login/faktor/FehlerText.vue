<script setup lang="ts">
import { faktorFehler } from './passkey'

defineProps<{ fehler: unknown }>()
</script>

<template>
  <p
    v-if="fehler"
    role="alert"
    class="mb-0 rounded-lg bg-danger-100 p-3 text-center text-[15px] text-danger-700 dark:bg-red-950 dark:text-red-300"
  >
    {{ faktorFehler(fehler) }}
  </p>
</template>
