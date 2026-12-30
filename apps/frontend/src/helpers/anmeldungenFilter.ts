import type { ColumnFiltersState } from '@tanstack/vue-table'
import type { LocationQuery } from 'vue-router'

/** Kacheln und Aufgaben der Übersicht verlinken auf eine gefilterte Liste */
export const anmeldungenFilter = ({ status, foto }: LocationQuery): ColumnFiltersState => [
  ...(status ? [{ id: 'status', value: [status].flat() }] : []),
  ...(foto ? [{ id: 'foto', value: foto }] : []),
]
