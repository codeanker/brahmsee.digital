<script setup lang="ts" generic="T extends string">
import type { Component } from 'vue'

/** Zwei oder drei Ansichten derselben Daten */
defineProps<{ optionen: { wert: T; text: string; symbol?: Component }[]; label: string }>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <div
    class="inline-flex max-w-full overflow-x-auto rounded-[10px] bg-gray-100 p-[3px] dark:bg-gray-800"
    role="group"
    :aria-label="label"
  >
    <button
      v-for="{ wert, text, symbol } in optionen"
      :key="wert"
      type="button"
      class="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-700"
      :class="
        model === wert
          ? 'bg-white font-semibold text-primary-700 shadow dark:bg-gray-700 dark:text-primary-300'
          : 'text-gray-600 hover:text-primary-700 dark:text-gray-400'
      "
      :aria-pressed="model === wert"
      @click="model = wert"
    >
      <component
        :is="symbol"
        v-if="symbol"
        class="size-4"
        aria-hidden="true"
      />
      {{ text }}
    </button>
  </div>
</template>
