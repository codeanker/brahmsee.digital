<script setup lang="ts">
import EssSymbol from './EssSymbol.vue'
import type { Mengen } from './rechnen'

/** Wie viele was essen und was sie nicht vertragen */
defineProps<{ mengen: Mengen }>()

const essen = [
  { art: 'OMNIVOR', feld: 'omnivor', name: 'Omnivor' },
  { art: 'VEGETARISCH', feld: 'vegetarisch', name: 'Vegetarisch' },
  { art: 'VEGAN', feld: 'vegan', name: 'Vegan' },
] as const
const ohne = [
  { feld: 'ohneSchwein', name: 'ohne Schwein' },
  { feld: 'ohneLaktose', name: 'ohne Laktose' },
  { feld: 'ohneGluten', name: 'ohne Gluten' },
  { feld: 'ohneFructose', name: 'ohne Fructose' },
  { feld: 'weitere', name: 'Weitere' },
] as const
</script>

<template>
  <dl class="mb-5 grid grid-cols-3 gap-3 xl:grid-cols-[1fr_1fr_1fr_minmax(450px,2.2fr)]">
    <div
      v-for="{ art, feld, name } in essen"
      :key="feld"
      class="flex items-center gap-3.5 rounded-xl border border-gray-200 px-4 py-3 dark:border-gray-700 max-sm:flex-col max-sm:items-start max-sm:gap-2 max-sm:px-3"
    >
      <span class="flex size-[46px] shrink-0 items-center justify-center rounded-xl bg-primary-100 dark:bg-primary-950 max-sm:size-9">
        <EssSymbol
          :art="art"
          groesse="size-6"
        />
      </span>
      <div class="flex flex-col-reverse">
        <dt class="text-slate-600 dark:text-gray-400">{{ name }}</dt>
        <dd class="mb-0 text-2xl font-semibold leading-7">{{ mengen[feld] }}</dd>
      </div>
    </div>
    <div class="col-span-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-xl border border-gray-200 px-4 py-3 dark:border-gray-700 xl:col-span-1 xl:gap-x-2">
      <div
        v-for="{ feld, name } in ohne"
        :key="feld"
        class="flex flex-col-reverse"
      >
        <dt class="whitespace-nowrap text-[12px] text-slate-600 dark:text-gray-400">{{ name }}</dt>
        <dd class="mb-0 text-lg font-semibold leading-6">{{ mengen[feld] }}</dd>
      </div>
    </div>
  </dl>
</template>
