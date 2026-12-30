<script setup lang="ts" generic="T extends string">
/** Zwei oder drei Ansichten derselben Daten */
defineProps<{ optionen: { wert: T; text: string }[]; label: string }>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <div
    class="inline-flex max-w-full overflow-x-auto rounded-[10px] bg-slate-100 p-[3px] dark:bg-slate-800"
    role="group"
    :aria-label="label"
  >
    <button
      v-for="{ wert, text } in optionen"
      :key="wert"
      type="button"
      class="h-8 whitespace-nowrap rounded-lg px-3.5 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-700"
      :class="
        model === wert
          ? 'bg-white font-semibold text-primary-700 shadow dark:bg-gray-700 dark:text-primary-300'
          : 'text-slate-600 hover:text-primary-700 dark:text-gray-400'
      "
      :aria-pressed="model === wert"
      @click="model = wert"
    >
      {{ text }}
    </button>
  </div>
</template>
