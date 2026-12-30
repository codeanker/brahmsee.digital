import type { ColumnFiltersState, PaginationState, SortingState } from '@tanstack/vue-table'
import type { Ref } from 'vue'

/** Bereitet Seite, Filter und Sortierung einer Tabelle für die Listen-Prozeduren auf */
export function toTableInput(
  pagination: Ref<PaginationState>,
  filter: Ref<ColumnFiltersState>,
  orderBy: Ref<SortingState>
) {
  return {
    pagination: { pageIndex: pagination.value.pageIndex, pageSize: pagination.value.pageSize },
    filter: Object.fromEntries(filter.value.map(({ id, value }) => [id, value])),
    // Welche Attribute erlaubt sind, prüft der Server
    orderBy: orderBy.value as { id: any; desc: boolean }[],
  }
}
