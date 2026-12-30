import '@tanstack/vue-table'
import type { RouteLocationNormalizedLoadedGeneric, RouteLocationRaw } from 'vue-router'
import type { Option } from './components/BasicInputs/BasicSelect.vue'
import type { MaybeRef } from 'vue'

type Breadcrumb = {
  text: string
  to?: RouteLocationRaw
}

type BreadcrumbDefinition = Breadcrumb | ((route: RouteLocationNormalizedLoadedGeneric) => Breadcrumb)

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean
    breadcrumbs?: BreadcrumbDefinition[]
  }
}

declare module '@tanstack/vue-table' {
  type FilterOption = Option & { count?: number }

  type ColumnFilters =
    | {
        type: 'select' | 'multi-select'
        options: FilterOption[] | (() => Promise<FilterOption[]>)
      }
    | {
        type: 'text'
      }
    | {
        type: 'date'
      }
    | {
        type: 'date-range'
      }
    | {
        type: 'number'
      }
    | {
        /** Von und bis als Zahl, jede Grenze darf fehlen */
        type: 'number-range'
      }

  interface ColumnMeta {
    class?: {
      header?: string
      body?: string
      footer?: string
    }

    /** Spalte gibt es hier nicht, auch nicht in der Spaltenauswahl */
    hidden?: MaybeRef<boolean>
    /** Spalte ist erst nach Auswahl sichtbar */
    optional?: boolean
    /** Attribut, nach dem der Server sortiert, falls es von der Spalten-ID abweicht */
    sortKey?: string
    filter?: {
      label?: string
      /** Filter steht erst nach Auswahl unter „Weitere Filter“ in der Leiste */
      optional?: boolean
      /** Reihenfolge der Knöpfe, ohne Angabe 0 */
      order?: number
    } & ColumnFilters
  }
}
