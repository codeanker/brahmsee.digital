<script setup lang="ts">
import { istIn, nachtName, tagMonat } from '@/helpers/naechte'

/** Übernachtungen einzeln an- und abwählen, eine Kachel je Nacht */
const { naechte } = defineProps<{
  label: string
  naechte: Date[]
  /** Mit Datum und mehr Platz, für das öffentliche Formular */
  gross?: boolean
  disabled?: boolean
}>()
const gewaehlt = defineModel<Date[]>({ required: true })

function wechsle(nacht: Date) {
  const schlaeft = istIn(gewaehlt.value, nacht)
  gewaehlt.value = naechte.filter((n) => (n.getTime() === nacht.getTime() ? !schlaeft : istIn(gewaehlt.value, n)))
}
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="mb-1.5 font-medium">{{ label }}</legend>
    <div
      class="grid"
      :class="
        gross
          ? 'grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-2'
          : 'grid-cols-[repeat(auto-fit,minmax(80px,1fr))] gap-1.5'
      "
    >
      <label
        v-for="nacht in naechte"
        :key="nacht.getTime()"
        class="flex cursor-pointer flex-col items-center gap-1 whitespace-nowrap rounded-xl border px-1 font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-700"
        :class="[
          gross ? 'py-3.5' : 'py-2 text-[length:var(--schrift-sm,13px)]',
          istIn(gewaehlt, nacht)
            ? 'border-primary-700 bg-primary-200 dark:border-primary-500 dark:bg-primary-900'
            : 'border-slate-300 dark:border-gray-600',
          disabled && 'cursor-not-allowed opacity-60',
        ]"
      >
        <input
          type="checkbox"
          :checked="istIn(gewaehlt, nacht)"
          :disabled="disabled"
          @change="wechsle(nacht)"
        />
        {{ nachtName(nacht) }}
        <span
          v-if="gross"
          class="text-sm font-normal text-slate-600 dark:text-gray-400"
          >{{ tagMonat(nacht) }}</span
        >
      </label>
    </div>
  </fieldset>
</template>
