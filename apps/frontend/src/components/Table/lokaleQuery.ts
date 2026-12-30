import type { ColumnFiltersState, SortingState } from '@tanstack/vue-table'
import { computed, type Ref } from 'vue'

import type { Query } from './DataTable.vue'

type Quelle<T> = {
  zeilen: Ref<T[]>
  isFetching: Ref<boolean>
  refetch: () => unknown
}

type Regeln<T> = {
  /** Wonach eine Spalte sortiert, unter ihrem `sortKey` oder ihrer ID */
  sortierung?: Record<string, (zeile: T) => string | number>
  filter?: Record<string, (zeile: T, wert: any) => boolean>
  /** Zeilen mit gleichem Wert bleiben auch sortiert beieinander, für Zwischenüberschriften */
  gruppe?: (zeile: T) => number
}

const vergleiche = (a: string | number, b: string | number) =>
  typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'de', { numeric: true })

export function sortiere<T>(zeilen: T[], orderBy: SortingState, sortierung: Regeln<T>['sortierung'] = {}) {
  const stufen = orderBy.flatMap(({ id, desc }) => (sortierung[id] ? [{ wert: sortierung[id], faktor: desc ? -1 : 1 }] : []))
  return [...zeilen].sort((a, b) => {
    for (const { wert, faktor } of stufen) {
      const ergebnis = vergleiche(wert(a), wert(b))
      if (ergebnis !== 0) return ergebnis * faktor
    }
    return 0
  })
}

export const filtere = <T>(zeilen: T[], filter: ColumnFiltersState, regeln: Regeln<T>['filter'] = {}) =>
  zeilen.filter((zeile) => filter.every(({ id, value }) => regeln[id]?.(zeile, value) ?? true))

/** Sortiert, filtert und blättert Zeilen, die schon ganz im Browser liegen, für `DataTable` */
export function lokaleQuery<T>({ zeilen, isFetching, refetch }: Quelle<T>, { sortierung, filter, gruppe }: Regeln<T>): Query<T> {
  return (pagination, columnFilters, orderBy) => {
    const treffer = computed(() => {
      const sortiert = sortiere(filtere(zeilen.value, columnFilters.value, filter), orderBy.value, sortierung)
      return gruppe ? sortiert.sort((a, b) => gruppe(a) - gruppe(b)) : sortiert
    })
    const data = computed(() => {
      const { pageIndex, pageSize } = pagination.value
      const total = treffer.value.length
      return {
        data: treffer.value.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
        total,
        pagination: { pageIndex, pageSize, pages: Math.ceil(total / pageSize) },
      }
    })
    // DataTable braucht von einer Abfrage nur diese Felder
    return { data, isFetching, isSuccess: computed(() => !isFetching.value), refetch } as unknown as ReturnType<Query<T>>
  }
}
