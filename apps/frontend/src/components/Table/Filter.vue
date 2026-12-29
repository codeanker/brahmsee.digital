<script setup lang="ts" generic="TData extends RowData">
import { formatDate } from '@codeanker/helpers'
import { ChevronDownIcon, MagnifyingGlassIcon } from '@heroicons/vue/24/outline'
import type { Column, RowData } from '@tanstack/vue-table'
import { useAsyncState } from '@vueuse/core'
import { computed, ref } from 'vue'
import BasicDatepicker from '../BasicInputs/BasicDatepicker.vue'
import BasicInputNumber from '../BasicInputs/BasicInputNumber.vue'
import type { Option } from '../BasicInputs/BasicSelect.vue'
import { getFilterLabel } from './columnLabel'
import TablePopover from './TablePopover.vue'

const { column } = defineProps<{
  column: Column<TData>
}>()

const open = ref(false)

const type = computed(() => column.columnDef.meta?.filter?.type ?? 'text')
const label = computed(() => getFilterLabel(column))

const { state: options } = useAsyncState<Option[]>(async () => {
  const filter = column.columnDef.meta?.filter
  if (filter?.type !== 'select' && filter?.type !== 'multi-select') {
    return []
  }
  return typeof filter.options === 'function' ? await filter.options() : filter.options
}, [])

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
    return (value.value as Date[])
      .filter(Boolean)
      .map((d) => formatDate(d))
      .join(' bis ')
  }
  if (type.value === 'date') {
    return formatDate(value.value)
  }
  return String(value.value)
})

function toggleOption(option: Option) {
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

function setValue(next: unknown) {
  // Der Kalender liefert null, wenn die Auswahl geleert wird
  column.setFilterValue(next === null || next === '' ? undefined : next)
}
</script>

<template>
  <div
    v-if="type === 'text'"
    class="relative w-full sm:w-60"
  >
    <MagnifyingGlassIcon class="size-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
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
        >{{ label }}<template v-if="summary">: {{ summary }}</template></span
      >
      <ChevronDownIcon class="size-4" />
    </template>

    <fieldset
      v-if="type === 'select' || type === 'multi-select'"
      class="max-h-72 overflow-y-auto"
    >
      <legend class="sr-only">{{ label }}</legend>
      <label
        v-for="option in options"
        :key="String(option.value)"
        class="flex items-center gap-x-3 py-1.5 cursor-pointer"
      >
        <input
          type="checkbox"
          :checked="selectedValues.includes(option.value)"
          @change="toggleOption(option)"
        />
        {{ option.label }}
      </label>
    </fieldset>

    <BasicInputNumber
      v-if="type === 'number'"
      :label="label"
      :model-value="value ?? ''"
      @update:model-value="setValue"
    />

    <BasicDatepicker
      v-if="type === 'date' || type === 'date-range'"
      :label="label"
      :model-value="value"
      :range="type === 'date-range'"
      @update:model-value="setValue"
    />

    <button
      v-if="summary"
      type="button"
      class="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700 w-full text-left font-medium text-primary-700 dark:text-primary-400"
      @click="column.setFilterValue(undefined)"
    >
      Auswahl löschen
    </button>
  </TablePopover>
</template>
