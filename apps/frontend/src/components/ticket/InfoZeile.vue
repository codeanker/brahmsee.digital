<script setup lang="ts">
import type { FunctionalComponent } from 'vue'

defineProps<{ icon: FunctionalComponent }>()
</script>

<template>
  <li class="flex items-start gap-2.5">
    <component
      :is="icon"
      class="mt-px size-[18px] shrink-0 text-slate-600 dark:text-gray-400"
      aria-hidden="true"
    />
    <span class="min-w-0 whitespace-pre-line break-words"><slot /></span>
  </li>
</template>
