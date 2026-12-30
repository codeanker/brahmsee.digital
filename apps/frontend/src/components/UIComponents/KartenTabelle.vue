<script setup lang="ts">
/** Kleine Tabelle in einer Karte, ohne Filter und Seiten. Die Zeilen kommen als `<tr>` in den Slot. */
defineProps<{
  spalten: { name: string; breite?: string; versteckt?: boolean }[]
}>()
</script>

<template>
  <div class="overflow-x-auto">
    <table
      class="w-full min-w-[480px] [&_tbody_td]:px-2.5 [&_tbody_td]:py-3.5 [&_tbody_tr:nth-child(even)]:bg-slate-50 dark:[&_tbody_tr:nth-child(even)]:bg-slate-800"
    >
      <thead>
        <tr class="border-b-2 border-slate-300 text-left dark:border-gray-700">
          <th
            v-for="{ name, breite, versteckt } in spalten"
            :key="name"
            scope="col"
            class="px-2.5 py-3.5 font-semibold"
            :style="{ width: breite }"
          >
            <span :class="{ 'sr-only': versteckt }">{{ name }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <slot />
      </tbody>
    </table>
  </div>
</template>
