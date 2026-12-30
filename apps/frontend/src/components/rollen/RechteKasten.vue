<script setup lang="ts">
import { CheckIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import { rechteText } from '@/helpers/rechteText'

/** Sagt in Worten, was eine Person mit der Rolle kann */
const { rechte, name } = defineProps<{ rechte: readonly string[]; name: string }>()
const zeilen = computed(() => rechteText(rechte))
</script>

<template>
  <section
    class="rounded-xl border border-primary-200 bg-primary-50 px-[17px] py-3.5 dark:border-primary-800 dark:bg-primary-950"
    aria-live="polite"
  >
    <h3 class="mb-2 text-base font-semibold">Das kann {{ name }} danach</h3>
    <ul class="flex flex-col gap-2">
      <li
        v-for="{ erlaubt, text } in zeilen"
        :key="text"
        class="flex gap-2.5"
      >
        <component
          :is="erlaubt ? CheckIcon : XMarkIcon"
          class="mt-0.5 size-[18px] shrink-0"
          :class="erlaubt ? 'text-primary-700 dark:text-primary-400' : 'text-red-700 dark:text-red-400'"
          aria-hidden="true"
        />
        {{ text }}
      </li>
    </ul>
  </section>
</template>
