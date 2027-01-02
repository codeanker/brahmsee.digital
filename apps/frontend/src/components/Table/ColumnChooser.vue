<script setup lang="ts" generic="TData extends RowData">
import type { Column, RowData, Table } from '@tanstack/vue-table'
import { ViewColumnsIcon } from '@heroicons/vue/24/outline'
import { computed, ref, unref } from 'vue'
import { getColumnLabel } from './columnLabel'
import TablePopover from './TablePopover.vue'

const { table } = defineProps<{
  table: Table<TData>
}>()

const emit = defineEmits<{ reset: [] }>()

const search = ref('')

const columns = computed(() =>
  table.getAllLeafColumns().filter((c) => unref(c.columnDef.meta?.hidden) !== true && getColumnLabel(c) !== '')
)
const filteredColumns = computed(() =>
  columns.value.filter((c) => getColumnLabel(c).toLowerCase().includes(search.value.trim().toLowerCase()))
)
const visibleCount = computed(() => columns.value.filter((c) => c.getIsVisible()).length)

// Mindestens eine Spalte bleibt stehen, sonst ist die Tabelle leer
function isLastVisible(column: Column<TData>) {
  return visibleCount.value === 1 && column.getIsVisible()
}
</script>

<template>
  <TablePopover
    align="end"
    label="Spalten auswählen"
  >
    <template #trigger>
      <ViewColumnsIcon class="size-5" />
    </template>

    <input
      v-model="search"
      type="search"
      placeholder="Spalten suchen"
      aria-label="Spalten suchen"
    />
    <div class="mt-3 max-h-72 overflow-y-auto">
      <label
        v-for="column in filteredColumns"
        :key="column.id"
        class="flex items-center gap-x-3 py-1.5 cursor-pointer"
      >
        <input
          type="checkbox"
          :checked="column.getIsVisible()"
          :disabled="isLastVisible(column)"
          @change="column.toggleVisibility()"
        />
        {{ getColumnLabel(column) }}
      </label>
      <p
        v-if="filteredColumns.length === 0"
        class="text-gray-600 dark:text-gray-400 mb-0"
      >
        Keine Spalte gefunden
      </p>
    </div>
    <div
      class="flex items-center justify-between border-t border-gray-200 dark:border-gray-700 mt-3 pt-3 whitespace-nowrap"
    >
      <button
        type="button"
        class="font-medium text-primary-700 dark:text-primary-400"
        @click="emit('reset')"
      >
        Standard wiederherstellen
      </button>
      <span class="text-sm text-gray-600 dark:text-gray-400">{{ visibleCount }} von {{ columns.length }}</span>
    </div>
  </TablePopover>
</template>
