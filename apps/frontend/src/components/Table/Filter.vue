<script setup lang="ts" generic="TData extends RowData">
import { dayjs, formatDate } from '@codeanker/helpers'
import { ChevronDownIcon, MagnifyingGlassIcon } from '@heroicons/vue/24/outline'
import type { Column, FilterOption, RowData } from '@tanstack/vue-table'
import { useAsyncState } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import BasicDatepicker from '../BasicInputs/BasicDatepicker.vue'
import BasicInputNumber from '../BasicInputs/BasicInputNumber.vue'
import { getFilterLabel } from './columnLabel'
import TablePopover from './TablePopover.vue'

const { column } = defineProps<{
  column: Column<TData>
}>()

const open = ref(false)
const search = ref('')

const type = computed(() => column.columnDef.meta?.filter?.type ?? 'text')
const isSelect = computed(() => type.value === 'select' || type.value === 'multi-select')
const label = computed(() => getFilterLabel(column))

const { state: options, execute: loadOptions } = useAsyncState<FilterOption[]>(async () => {
  const filter = column.columnDef.meta?.filter
  if (filter?.type !== 'select' && filter?.type !== 'multi-select') {
    return []
  }
  return typeof filter.options === 'function' ? await filter.options() : filter.options
}, [], { resetOnExecute: false })

// Seit dem Öffnen der Seite können neue Werte dazugekommen sein
watch(open, (isOpen) => isOpen && loadOptions())

const foundOptions = computed(() =>
  options.value.filter((o) => o.label.toLowerCase().includes(search.value.trim().toLowerCase()))
)

// Der Typ hängt von der Spalte ab und lässt sich hier nicht herleiten
const value = computed<any>(() => column.getFilterValue())

const selectedValues = computed<unknown[]>(() => {
  if (value.value === undefined || value.value === '') return []
  return Array.isArray(value.value) ? value.value : [value.value]
})

const summary = computed<string | undefined>(() => {
  if (!column.getIsFiltered()) return undefined

  if (type.value === 'select' || type.value === 'multi-select') {
    const labels = options.value.filter((o) => selectedValues.value.includes(o.value)).map((o) => o.label)
    return labels.length > 1 ? `${labels.length} ausgewählt` : labels[0]
  }
  if (type.value === 'date-range') {
    const [von, bis] = value.value as Date[]
    // Vorgaben wie „Letzte 30 Tage“ reichen bis heute
    if (von && bis && dayjs(bis).isSame(dayjs(), 'day') && !dayjs(von).isSame(dayjs(), 'day')) {
      return `Letzte ${dayjs(bis).diff(dayjs(von), 'day')} Tage`
    }
    return (value.value as Date[])
      .filter(Boolean)
      .map((d) => formatDate(d))
      .join(' bis ')
  }
  if (type.value === 'date') {
    return formatDate(value.value)
  }
  if (type.value === 'number-range') {
    const [from, to] = value.value as NumberRange
    if (from === null) return `bis ${to}`
    return to === null ? `ab ${from}` : `${from} bis ${to}`
  }
  return String(value.value)
})

function toggleOption(option: FilterOption) {
  if (type.value === 'multi-select') {
    const next = selectedValues.value.includes(option.value)
      ? selectedValues.value.filter((v) => v !== option.value)
      : [...selectedValues.value, option.value]
    column.setFilterValue(next.length > 0 ? next : undefined)
    return
  }

  column.setFilterValue(selectedValues.value.includes(option.value) ? undefined : option.value)
  open.value = false
}

type NumberRange = [number | null, number | null]

function setRange(index: 0 | 1, input: string) {
  const range: NumberRange = [...((value.value as NumberRange | undefined) ?? [null, null])]
  const number = Number.parseInt(input, 10)
  range[index] = Number.isNaN(number) || number < 0 ? null : number
  column.setFilterValue(range.every((v) => v === null) ? undefined : range)
}

function setValue(next: unknown) {
  // Der Kalender liefert null, wenn die Auswahl geleert wird
  column.setFilterValue(next === null || next === '' ? undefined : next)
}
</script>

<template>
  <div
    v-if="type === 'text'"
    class="relative w-full sm:w-72"
  >
    <MagnifyingGlassIcon class="size-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-600 dark:text-gray-400 pointer-events-none" />
    <input
      type="search"
      class="pl-10 bg-white dark:bg-dark-primary border-gray-300 dark:border-gray-700"
      :placeholder="`${label} suchen`"
      :aria-label="`${label} suchen`"
      :value="value ?? ''"
      @input="setValue(($event.target as HTMLInputElement).value)"
    />
  </div>

  <TablePopover
    v-else
    v-model:open="open"
    :label="`Nach ${label} filtern`"
    :active="summary !== undefined"
  >
    <template #trigger>
      <span
        >{{ label }}<template v-if="summary">: <strong class="font-semibold">{{ summary }}</strong></template></span
      >
      <ChevronDownIcon class="size-4" />
    </template>

    <input
      v-if="isSelect && options.length > 3"
      v-model="search"
      type="search"
      class="mb-3"
      :placeholder="`${label} suchen`"
      :aria-label="`${label} suchen`"
    />
    <fieldset
      v-if="isSelect"
      class="max-h-72 overflow-y-auto"
    >
      <legend class="sr-only">{{ label }}</legend>
      <label
        v-for="option in foundOptions"
        :key="String(option.value)"
        class="flex items-center gap-x-3 py-1.5 cursor-pointer"
      >
        <input
          type="checkbox"
          :checked="selectedValues.includes(option.value)"
          @change="toggleOption(option)"
        />
        <span class="grow">{{ option.label }}</span>
        <span
          v-if="option.count !== undefined"
          class="text-sm text-gray-600 dark:text-gray-400"
          >{{ option.count }}</span
        >
      </label>
      <p
        v-if="foundOptions.length === 0"
        class="text-gray-600 dark:text-gray-400 mb-0"
      >
        Nichts gefunden
      </p>
    </fieldset>

    <BasicInputNumber
      v-if="type === 'number'"
      :label="label"
      breite="voll"
      :model-value="value ?? ''"
      @update:model-value="setValue"
    />

    <fieldset
      v-if="type === 'number-range'"
      class="grid grid-cols-2 gap-3"
    >
      <legend class="sr-only">{{ label }}</legend>
      <label
        v-for="(text, index) in ['Von', 'Bis']"
        :key="text"
      >
        {{ text }}
        <input
          type="number"
          min="0"
          class="mt-1"
          :value="value?.[index] ?? ''"
          @change="setRange(index as 0 | 1, ($event.target as HTMLInputElement).value)"
        />
      </label>
    </fieldset>

    <BasicDatepicker
      v-if="type === 'date' || type === 'date-range'"
      :label="label"
      :model-value="value"
      :range="type === 'date-range'"
      breite="voll"
      @update:model-value="setValue"
    />

    <div class="flex items-center justify-between border-t border-gray-200 dark:border-gray-700 mt-3 pt-3">
      <button
        type="button"
        class="hover:underline disabled:text-gray-400 disabled:no-underline"
        :disabled="!summary"
        @click="column.setFilterValue(undefined)"
      >
        Auswahl löschen
      </button>
      <span
        v-if="isSelect"
        class="text-sm text-gray-600 dark:text-gray-400"
        >{{ selectedValues.length }} von {{ options.length }}</span
      >
    </div>
  </TablePopover>
</template>
