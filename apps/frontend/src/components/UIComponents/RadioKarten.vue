<script setup lang="ts" generic="T extends string">
import { useId, type Component } from 'vue'

import Badge from './Badge.vue'

/** Auswahl aus wenigen Möglichkeiten, die eine Erklärung brauchen */
defineProps<{
  label: string
  /** Die Überschrift der Karte sagt schon dasselbe, die Beschriftung bleibt für Screenreader */
  ohneUeberschrift?: boolean
  options: { value: T; label: string; description: string; /** Angabe am rechten Rand, z.B. ein Betrag */ wert?: string; /** Kurzer Hinweis vor dem Betrag */ hinweis?: string; symbol?: Component }[]
}>()
const model = defineModel<T>({ required: true })
const name = useId()
</script>

<template>
  <fieldset>
    <legend :class="ohneUeberschrift ? 'sr-only' : 'mb-1.5 font-medium'">{{ label }}</legend>
    <div class="flex flex-col gap-2">
      <label
        v-for="option in options"
        :key="option.value"
        class="flex cursor-pointer gap-3 rounded-xl border px-3.5 py-3 focus-within:ring-2 focus-within:ring-primary-700"
        :class="
          model === option.value
            ? 'border-primary-700 bg-primary-50 dark:border-primary-600 dark:bg-primary-950'
            : 'border-slate-300 dark:border-gray-700'
        "
      >
        <input
          v-model="model"
          type="radio"
          class="radio mt-0.5"
          :name="name"
          :value="option.value"
        />
        <span class="min-w-0 grow">
          <span class="block font-medium">{{ option.label }}</span>
          <span class="block text-sm text-slate-600 dark:text-gray-400">{{ option.description }}</span>
        </span>
        <component
          :is="option.symbol"
          v-if="option.symbol"
          class="size-6 shrink-0 self-center text-primary-700 dark:text-primary-400"
          aria-hidden="true"
        />
        <Badge
          v-if="option.hinweis"
          class="self-center"
          color="secondary"
          :text="option.hinweis"
        />
        <span
          v-if="option.wert"
          class="self-center whitespace-nowrap font-semibold tabular-nums"
          >{{ option.wert }}</span
        >
      </label>
    </div>
  </fieldset>
</template>
