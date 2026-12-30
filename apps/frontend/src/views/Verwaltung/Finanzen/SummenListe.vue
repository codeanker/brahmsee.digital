<script setup lang="ts">
/** Beträge untereinander mit Linien dazwischen, wie auf einem Kassenzettel */
defineProps<{ zeilen: { name: string; wert: string; farbe?: 'gut' | 'schlecht'; gross?: boolean }[] }>()

const farben = { gut: 'text-primary-700 dark:text-primary-400', schlecht: 'text-red-700 dark:text-red-400' }
</script>

<template>
  <dl class="mb-0">
    <div
      v-for="{ name, wert, farbe, gross } in zeilen"
      :key="name"
      class="flex items-baseline justify-between gap-3 border-t border-gray-200 py-2.5 dark:border-gray-700"
      :class="[farbe && farben[farbe], { 'text-lg': gross }]"
    >
      <dt>{{ name }}</dt>
      <dd class="mb-0 whitespace-nowrap font-semibold tabular-nums">{{ wert }}</dd>
    </div>
  </dl>
</template>
