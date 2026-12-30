<script setup lang="ts">
/** Was unter den Eingaben zusammenkommt */
defineProps<{ text: string; wert: string }>()
</script>

<template>
  <p
    class="mb-0 flex items-center justify-between gap-3 rounded-xl border border-primary-200 bg-primary-50 px-4 py-3.5 font-medium dark:border-primary-800 dark:bg-primary-950"
    aria-live="polite"
  >
    {{ text }}
    <strong class="text-xl font-semibold">{{ wert }}</strong>
  </p>
</template>
