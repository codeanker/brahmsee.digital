<script setup lang="ts">
import type { Mengen } from '@codeanker/api'

import ZahlFeld from '@/components/BasicInputs/ZahlFeld.vue'
import { nachAlter, type Groesse } from './useTshirts'

/** Ein Feld je Größe, Kinder links und Erwachsene rechts */
defineProps<{
  titel: string
  zeilen: { groesse: Groesse; hinweis: string; max?: number }[]
}>()
const mengen = defineModel<Mengen>({ required: true })
</script>

<template>
  <fieldset>
    <legend class="mb-2 font-semibold">{{ titel }}</legend>
    <div class="grid gap-x-[26px] 2xl:gap-x-4 sm:grid-cols-2">
      <div
        v-for="abschnitt in nachAlter(zeilen)"
        :key="abschnitt.name"
      >
        <div
          v-for="{ groesse, hinweis, max } in abschnitt.zeilen"
          :key="groesse.id"
          class="flex items-center justify-between gap-3 border-t border-gray-200 py-[5px] dark:border-gray-700"
        >
          <span class="2xl:whitespace-nowrap">
            <span class="mr-2 2xl:mr-1.5 font-medium">{{ groesse.name }}</span>
            <span class="text-sm text-slate-600 dark:text-gray-400">{{ hinweis }}</span>
          </span>
          <ZahlFeld
            :model-value="mengen[groesse.id] ?? 0"
            :label="`${titel}: ${groesse.name}`"
            :max="max ?? 10000"
            :disabled="max === 0"
            sofort
            null-zeigen
            breite="!w-[62px] 2xl:!w-[46px]"
            @update:model-value="(wert) => (mengen = { ...mengen, [groesse.id]: wert })"
          />
        </div>
      </div>
    </div>
  </fieldset>
</template>
