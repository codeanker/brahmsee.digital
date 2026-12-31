<script setup lang="ts">
defineProps<{ name: string; text: string }>()
</script>

<template>
  <li
    class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-gray-200 py-3.5 last:pb-0 dark:border-gray-700"
  >
    <div class="min-w-0 flex-1 basis-56">
      <span class="block font-medium">{{ name }}</span>
      <span class="block text-slate-600 dark:text-gray-400">{{ text }}</span>
    </div>
    <slot />
  </li>
</template>
