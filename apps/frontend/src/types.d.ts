import '@tanstack/vue-table'
import type { RouteLocationNormalizedLoadedGeneric, RouteLocationRaw } from 'vue-router'
import type { Option } from './components/BasicInputs/BasicSelect.vue'
import type { MaybeRef } from 'vue'

type Breadcrumb = {
  text: string
  to?: RouteLocationRaw
}

/** Ohne Ergebnis entfällt der Eintrag, z.B. weil er nur für Admins gilt */
type BreadcrumbDefinition = Breadcrumb | ((route: RouteLocationNormalizedLoadedGeneric) => Breadcrumb | undefined)

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean
    breadcrumbs?: BreadcrumbDefinition[]
    /** Der Drawer liegt auch auf breiten Bildschirmen über der Seite, statt daneben zu stehen */
    detailseite?: boolean
    /** Auf dem Smartphone stehen unten die Knöpfe der Seite statt der Leiste */
    ohneLeiste?: boolean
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

  type MobilPlatz = 'bild' | 'titel' | 'text' | 'angabe' | 'ende'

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
    /**
     * Platz in der Liste auf dem Smartphone. Ohne Angabe ist „foto“ das Bild, die erste andere Spalte der Titel,
     * Status und Aktionen stehen rechts, der Rest mit seinem Namen darunter.
     * `text` steht ohne Namen darunter, `false` lässt die Spalte weg.
     */
    mobil?: MaybeRef<MobilPlatz | false>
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
