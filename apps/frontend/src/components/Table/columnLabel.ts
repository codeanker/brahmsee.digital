import type { Column } from '@tanstack/vue-table'

/** Lesbarer Name einer Spalte für Filter und Spaltenauswahl */
export function getColumnLabel<TData>(column: Column<TData, unknown>): string {
  const { header } = column.columnDef
  return typeof header === 'string' ? header.trim() : column.id
}

/** Lesbarer Name des Filters, falls er vom Spaltennamen abweicht */
export function getFilterLabel<TData>(column: Column<TData, unknown>): string {
  return column.columnDef.meta?.filter?.label ?? getColumnLabel(column)
}
