<script setup lang="ts" generic="TData extends RowData">
import { ChevronDownIcon } from '@heroicons/vue/24/outline'
import type { Column, RowData } from '@tanstack/vue-table'
import { computed, ref } from 'vue'

import { getFilterLabel } from './columnLabel'
import TablePopover from './TablePopover.vue'

const { columns } = defineProps<{
  columns: Column<TData>[]
}>()

const emit = defineEmits<{ reset: [] }>()

/** IDs der Filter, die in der Leiste stehen */
const visible = defineModel<string[]>({ required: true })

const search = ref('')
const found = computed(() =>
  columns.filter((c) => getFilterLabel(c).toLowerCase().includes(search.value.trim().toLowerCase()))
)

const typeLabels = {
  text: 'Text',
  select: 'Auswahl',
  'multi-select': 'Auswahl',
  number: 'Zahl',
  'number-range': 'Zahl',
  date: 'Datum',
  'date-range': 'Zeitraum',
}

function toggle(column: Column<TData>) {
  if (visible.value.includes(column.id)) {
    // Ein Filter, den man nicht sieht, darf nicht weiter wirken
    column.setFilterValue(undefined)
    visible.value = visible.value.filter((id) => id !== column.id)
  } else {
    visible.value = [...visible.value, column.id]
  }
}
</script>

<template>
  <TablePopover label="Weitere Filter">
    <template #trigger>
      <span>Weitere Filter</span>
      <ChevronDownIcon class="size-4" />
    </template>

    <input
      v-model="search"
      type="search"
      placeholder="Weitere Filter suchen"
      aria-label="Weitere Filter suchen"
    />
    <div class="mt-3 max-h-72 overflow-y-auto">
      <label
        v-for="column in found"
        :key="column.id"
        class="flex items-start gap-x-3 py-1 cursor-pointer"
      >
        <input
          type="checkbox"
          class="mt-1"
          :checked="visible.includes(column.id)"
          @change="toggle(column)"
        />
        <span>
          {{ getFilterLabel(column) }}
          <span class="block text-sm text-gray-600 dark:text-gray-400">
            {{ typeLabels[column.columnDef.meta?.filter?.type ?? 'text'] }}
          </span>
        </span>
      </label>
      <p
        v-if="found.length === 0"
        class="text-gray-600 dark:text-gray-400 mb-0"
      >
        Kein Filter gefunden
      </p>
    </div>
    <div class="flex items-center justify-between border-t border-gray-200 dark:border-gray-700 mt-3 pt-3">
      <button
        type="button"
        class="hover:underline"
        @click="emit('reset')"
      >
        Auswahl löschen
      </button>
      <span class="text-sm text-gray-600 dark:text-gray-400">{{ visible.length }} von {{ columns.length }}</span>
    </div>
  </TablePopover>
</template>
