<script setup lang="ts">
/** Große Zahlen über einer Tabelle, jede mit ihrer Bedeutung darunter */
defineProps<{
  zahlen: { text: string; wert: number | string; farbe?: 'gut' | 'schlecht' | 'offen' }[]
}>()

const farben = { gut: 'text-primary-700 dark:text-primary-400', schlecht: 'text-red-700 dark:text-red-400', offen: 'text-orange-800 dark:text-yellow-300' }
</script>

<template>
  <dl class="mb-6 flex flex-wrap gap-x-10 gap-y-4">
    <div
      v-for="{ text, wert, farbe } in zahlen"
      :key="text"
      class="flex flex-col-reverse"
    >
      <dt class="text-slate-600 dark:text-gray-400">{{ text }}</dt>
      <dd
        class="mb-0 text-2xl font-semibold leading-7"
        :class="farbe && farben[farbe]"
      >
        {{ wert }}
      </dd>
    </div>
  </dl>
</template>
