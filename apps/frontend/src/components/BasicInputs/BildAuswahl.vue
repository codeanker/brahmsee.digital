<script setup lang="ts" generic="T extends string">
import { CheckIcon } from '@heroicons/vue/24/outline'
import { useId } from 'vue'

/** Eine von mehreren Kacheln wählen. Als Radiogruppe geht sie mit den Pfeiltasten. */
defineProps<{
  label: string
  optionen: { wert: T; text: string; bild?: string; /** Klasse für einen Farbpunkt statt eines Bildes */ punkt?: string }[]
  /** `viele` nimmt so viele kleine Kacheln in eine Zeile, wie hineinpassen */
  spalten: 2 | 3 | 'viele'
}>()
defineSlots<{
  /** Eigenes Bild, zum Beispiel eine Zeichnung. Der Name steht dann mittig darunter. */
  bild?(props: { wert: T }): unknown
}>()
const model = defineModel<T>({ required: true })
const name = useId()
</script>

<template>
  <fieldset>
    <legend class="sr-only">{{ label }}</legend>
    <div
      class="grid gap-2.5"
      :class="{
        'grid-cols-2': spalten === 2,
        'grid-cols-2 sm:grid-cols-3': spalten === 3,
        'grid-cols-[repeat(auto-fill,minmax(94px,1fr))]': spalten === 'viele',
      }"
    >
      <label
        v-for="{ wert, text, bild, punkt } in optionen"
        :key="wert"
        class="relative flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-[10px] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary-700"
        :class="[
          model === wert
            ? 'border-2 border-primary-700 bg-primary-50 font-semibold dark:border-primary-500 dark:bg-primary-950'
            : 'm-px border border-gray-200 bg-white font-medium hover:border-gray-400 dark:border-gray-700 dark:bg-dark-secondary',
          { 'items-center gap-1.5 px-1 pb-2 pt-2.5': $slots.bild },
        ]"
      >
        <input
          v-model="model"
          type="radio"
          class="absolute inset-0 m-0 size-full cursor-pointer opacity-0"
          :name="name"
          :value="wert"
        />
        <slot
          name="bild"
          :wert="wert"
        />
        <img
          v-if="bild"
          :src="bild"
          alt=""
          class="block aspect-video w-full object-cover"
        />
        <span
          v-if="$slots.bild"
          class="max-w-full truncate text-[13px] leading-[18px]"
          >{{ text }}</span
        >
        <span
          v-else
          class="flex items-center gap-2 px-2.5 py-[7px]"
        >
          <span
            v-if="punkt"
            class="size-3 shrink-0 rounded-full"
            :class="punkt"
          />
          <span class="min-w-0 grow truncate">{{ text }}</span>
          <CheckIcon
            v-if="model === wert"
            class="size-[17px] shrink-0 stroke-2 text-primary-700 dark:text-primary-400"
          />
        </span>
      </label>
    </div>
  </fieldset>
</template>
