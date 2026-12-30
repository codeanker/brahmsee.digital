<script setup lang="ts">
/** Bezeichnungen und Werte, jede zweite Zeile hinterlegt */
defineProps<{ daten: { name: string; wert: string }[] }>()
</script>

<template>
  <dl class="mb-0">
    <div
      v-for="{ name, wert } in daten"
      :key="name"
      class="grid grid-cols-[minmax(min-content,2fr)_minmax(0,3fr)] items-center gap-3 rounded-lg px-3 py-2.5 odd:bg-slate-50 dark:odd:bg-slate-800"
    >
      <dt class="font-medium">{{ name }}</dt>
      <dd class="mb-0 min-w-0 break-words">{{ wert }}</dd>
    </div>
  </dl>
</template>
