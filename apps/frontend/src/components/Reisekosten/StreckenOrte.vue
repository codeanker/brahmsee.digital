<script setup lang="ts">
/** Start, Zwischenziele und Ziel einer Fahrt untereinander */
defineProps<{ orte: { text: string }[] }>()
</script>

<template>
  <ol class="mb-0 flex list-none flex-col gap-2 pl-0">
    <li
      v-for="(ort, i) in orte"
      :key="i"
      class="flex items-center gap-3 rounded-lg bg-slate-100 px-3.5 py-2.5 dark:bg-slate-800"
    >
      <span
        class="size-3 shrink-0 rounded-full border-[3px] border-primary-700 dark:border-primary-500"
        :class="{ 'bg-primary-700 dark:bg-primary-500': i === orte.length - 1 }"
        aria-hidden="true"
      />
      <span class="w-10 shrink-0 text-slate-600 dark:text-gray-400">{{ i === 0 ? 'Von' : i === orte.length - 1 ? 'Nach' : 'Über' }}</span>
      <span class="min-w-0 break-words">{{ ort.text || '–' }}</span>
    </li>
  </ol>
</template>
