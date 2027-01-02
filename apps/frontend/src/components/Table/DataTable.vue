<script setup lang="ts" generic="TData extends RowData">
import { getColumnLabel } from './columnLabel'
import illustrationNoData from '@/assets/illustration/undraw_empty_4zx0.svg'
import { useBildschirm } from '@/composables/useBildschirm'
import cn from '@/helpers/cn'
import type { QueryResponse } from '@codeanker/api'
import {
  ArrowPathIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpDownIcon,
  ChevronUpIcon,
  AdjustmentsHorizontalIcon,
  FunnelIcon,
} from '@heroicons/vue/24/solid'
import { type UseQueryDefinedReturnType } from '@tanstack/vue-query'
import {
  FlexRender,
  getCoreRowModel,
  getFacetedRowModel,
  useVueTable,
  type Column,
  type ColumnDef,
  type ColumnFiltersState,
  type Header,
  type OnChangeFn,
  type PaginationState,
  type RowData,
  type RowSelectionState,
  type SortDirection,
  type SortingState,
  type VisibilityState,
} from '@tanstack/vue-table'
import { useLocalStorage } from '@vueuse/core'
import { computed, ref, unref, watch, type Ref, type VNode } from 'vue'
import { useRoute } from 'vue-router'
import LoadingBar from '../LoadingBar.vue'
import Button from '../UIComponents/Button.vue'
import ColumnChooser from './ColumnChooser.vue'
import Filter from './Filter.vue'
import MobileListe from './MobileListe.vue'
import MoreFilters from './MoreFilters.vue'
import SavedFilters from './SavedFilters.vue'

export type Query<T> = (
  pagination: Ref<PaginationState>,
  filter: Ref<ColumnFiltersState>,
  orderBy: Ref<SortingState>
) => UseQueryDefinedReturnType<QueryResponse<T>, any>

const props = defineProps<{
  columns: ColumnDef<TData, any>[]
  query: Query<TData>
  initialPagination?: PaginationState
  initialSort?: SortingState
  initialFilters?: ColumnFiltersState
  /** Name, unter dem Spaltenauswahl und Filter gespeichert werden. Ohne Angabe gilt der Name der Route. */
  storageKey?: string
  /** Zeilen mit dieser ID lassen sich auswählen, die Aktionen dazu stehen im Slot `selection` */
  selectId?: (row: TData) => string
  /** Überschrift, unter der aufeinanderfolgende Zeilen zusammenstehen */
  groupBy?: (row: TData) => string
  /** Angabe neben der Überschrift einer Gruppe, z.B. eine Summe */
  groupInfo?: (row: TData) => string
  /** Spalte, unter der die Angabe zur Gruppe steht. Ohne Spalte steht sie neben der Überschrift. */
  groupInfoSpalte?: string
  /** Was gezählt wird, in Einzahl und Mehrzahl. Ohne Angabe sind es Ergebnisse. */
  einheit?: [eins: string, viele: string]
  /** Hebt die Zeile hervor, die gerade daneben geöffnet ist */
  isActive?: (row: TData) => boolean
  /** Alle Zeilen stehen auf einer Seite */
  hidePagination?: boolean
  /** Kurze Tabelle ohne Filter und Spaltenauswahl */
  ohneLeiste?: boolean
  /** Zeilen lassen sich nicht öffnen */
  nurLesen?: boolean
}>()

const emit = defineEmits<{
  click: [row: TData]
  dblclick: [row: TData]
  refresh: []
}>()

defineSlots<{
  filter?: () => VNode[]
  selection?: (props: { ids: string[]; clear: () => void }) => VNode[]
}>()

function useUpdater<T>(ref: Ref<T>): OnChangeFn<T> {
  return (updater) => {
    if (typeof updater === 'function') {
      // @ts-expect-error Type Inference seems broken
      ref.value = updater(ref.value)
    } else {
      ref.value = updater
    }
  }
}

const pagination = ref<PaginationState>(
  props.initialPagination ?? {
    pageIndex: 0,
    pageSize: 10,
  }
)
/** Filter, die außerhalb liegen, z.B. in der Adresse. Ohne Angabe merkt sie sich die Tabelle selbst. */
const filters = defineModel<ColumnFiltersState>('filters')
const eigeneFilter = ref<ColumnFiltersState>(props.initialFilters ?? [])
const columnFilters = computed<ColumnFiltersState>({
  get: () => filters.value ?? eigeneFilter.value,
  set: (werte) => {
    eigeneFilter.value = werte
    filters.value = werte
  },
})
const columnSorting = ref<SortingState>(props.initialSort ?? [])

const route = useRoute()
const storageKey = props.storageKey ?? String(route.name)
const storedVisibility = useLocalStorage<VisibilityState>(`table-columns:${storageKey}`, {})
const extraFilters = useLocalStorage<string[]>(`table-filters:${storageKey}`, [])
const rowSelection = ref<RowSelectionState>({})

// Dieselbe Regel, nach der TanStack Table eine ID aus dem Pfad bildet
function columnId(column: ColumnDef<TData, any>): string {
  return column.id ?? ('accessorKey' in column ? String(column.accessorKey).replaceAll('.', '_') : String(column.header))
}

const sortKeys = new Map(props.columns.map((c) => [columnId(c), c.meta?.sortKey]))
const serverSorting = computed<SortingState>(() =>
  columnSorting.value.map(({ id, desc }) => ({ id: sortKeys.get(id) ?? id, desc }))
)

// Zusätzliche Spalten sind aus, bis sie jemand einschaltet
const defaultVisibility: VisibilityState = Object.fromEntries(
  props.columns.filter((c) => c.meta?.optional === true).map((c) => [columnId(c), false])
)
const istLetzteEbene = (ebene: number) => ebene === table.getHeaderGroups().length - 1
const columnVisibility = computed<VisibilityState>(() => ({ ...defaultVisibility, ...storedVisibility.value }))

const query = props.query(pagination, columnFilters, serverSorting)
const data = computed(() => query.data.value.data)

const table = useVueTable({
  data,
  get rowCount() {
    return query.data.value.total
  },
  get pageCount() {
    return query.data.value.pagination.pages
  },
  columns: props.columns,
  getCoreRowModel: getCoreRowModel(),
  getFacetedRowModel: getFacetedRowModel(),
  manualPagination: true,
  manualFiltering: true,
  manualSorting: true,
  onPaginationChange: useUpdater(pagination),
  onColumnFiltersChange: useUpdater(columnFilters),
  onSortingChange: useUpdater(columnSorting),
  onColumnVisibilityChange: (updater) => {
    storedVisibility.value = typeof updater === 'function' ? updater(columnVisibility.value) : updater
  },
  onRowSelectionChange: useUpdater(rowSelection),
  enableRowSelection: props.selectId !== undefined,
  getRowId: props.selectId,
  sortDescFirst: false,
  state: {
    get pagination() {
      return pagination.value
    },
    get columnFilters() {
      return columnFilters.value
    },
    get sorting() {
      return columnSorting.value
    },
    get columnVisibility() {
      return columnVisibility.value
    },
    get rowSelection() {
      return rowSelection.value
    },
  },
})

// Suchfelder stehen links, danach folgen die Filterknöpfe
const isText = (c: Column<TData>) => (c.columnDef.meta?.filter?.type ?? 'text') === 'text'
const isOptional = (c: Column<TData>) => c.columnDef.meta?.filter?.optional === true

const filterColumns = computed(() =>
  table
    .getAllLeafColumns()
    .filter((c) => c.columnDef.enableColumnFilter === true && unref(c.columnDef.meta?.hidden) !== true)
)
const searchColumns = computed(() => filterColumns.value.filter((c) => isText(c) && !isOptional(c)))
const filterOrder = (c: Column<TData>) => c.columnDef.meta?.filter?.order ?? 0
const buttonColumns = computed(() =>
  filterColumns.value
    .filter((c) => !isText(c) || isOptional(c))
    .sort((a, b) => filterOrder(a) - filterOrder(b))
)
const hasOptionalFilters = computed(() => buttonColumns.value.some(isOptional))

// Gespeichert ist nur die Abweichung vom Standard, damit neue Filter von selbst erscheinen
const visibleFilters = computed<string[]>({
  get: () =>
    buttonColumns.value.filter((c) => isOptional(c) === extraFilters.value.includes(c.id)).map((c) => c.id),
  set: (ids) =>
    (extraFilters.value = buttonColumns.value.filter((c) => isOptional(c) === ids.includes(c.id)).map((c) => c.id)),
})
const visibleButtonColumns = computed(() =>
  buttonColumns.value.filter((c) => visibleFilters.value.includes(c.id) || c.getIsFiltered())
)

function resetFilters() {
  table.setColumnFilters([])
  extraFilters.value = []
}

function applyFilters(filters: ColumnFiltersState) {
  const known = filters.flatMap(({ id, value }) => {
    const column = filterColumns.value.find((c) => c.id === id)
    if (column === undefined) return []
    const type = column.columnDef.meta?.filter?.type
    if (type === 'date') return [{ id, value: new Date(value as string) }]
    if (type === 'date-range') return [{ id, value: (value as string[]).map((v) => new Date(v)) }]
    return [{ id, value }]
  })
  table.setColumnFilters(known)
}

// Auf dem Smartphone steht nur die Suche in der Leiste, der Rest hinter einem Knopf
const { istSmartphone } = useBildschirm()
const filterOffen = ref(false)
const anzahlFilter = computed(() => columnFilters.value.filter(({ id }) => !searchColumns.value.some((c) => c.id === id)).length)

const sortierbar = computed(() =>
  table.getVisibleLeafColumns().filter((c) => c.columnDef.enableSorting === true && unref(c.columnDef.meta?.hidden) !== true)
)
const sortierung = computed({
  get: () => (columnSorting.value[0] ? `${columnSorting.value[0].id}:${columnSorting.value[0].desc}` : ''),
  set: (wert) => {
    const [id, desc] = wert.split(':')
    columnSorting.value = id ? [{ id, desc: desc === 'true' }] : []
  },
})

const selectedIds = computed(() => Object.keys(rowSelection.value))

function clearSelection() {
  rowSelection.value = {}
}

// Eine Auswahl, die man nicht mehr sieht, darf keine Aktion auslösen
watch(columnFilters, () => {
  table.setPageIndex(0)
  clearSelection()
})

const visibleColumnCount = computed(
  () =>
    table.getVisibleLeafColumns().filter((c) => unref(c.columnDef.meta?.hidden) !== true).length +
    (props.selectId ? 1 : 0)
)
/** Ohne Angaben im Fuß gibt es keine Fußzeile, sonst liest ein Screenreader eine leere Zeile vor */
const hatFuss = computed(() => table.getVisibleLeafColumns().some(({ columnDef }) => columnDef.footer !== undefined))
/** Wie viele Spalten vor der stehen, unter der die Angabe zur Gruppe steht. -1, wenn sie neben der Überschrift steht. */
const infoIndex = computed(() =>
  table
    .getVisibleLeafColumns()
    .filter((c) => unref(c.columnDef.meta?.hidden) !== true)
    .findIndex(({ id }) => id === props.groupInfoSpalte)
)

// Ohne eigene Breite richtet sich eine Spalte nach ihrem Inhalt, 150 ist die Vorgabe von TanStack Table
function columnWidth({ columnDef: { size } }: Column<TData>): string | undefined {
  return size === undefined || size === 150 ? undefined : `${size}px`
}

function groupTitle(index: number): string | undefined {
  if (props.groupBy === undefined) return undefined
  const rows = table.getRowModel().rows
  const title = props.groupBy(rows[index].original)
  return index > 0 && props.groupBy(rows[index - 1].original) === title ? undefined : title
}

defineExpose({
  query,
  table,
})

// const paginationButtons = computed(() =>
//   generatePagination(query.data.value.pagination.pages, query.data.value.pagination.page + 1)
// )

function refresh() {
  emit('refresh')
  query.refetch()
}

function isSortingEnabled({ column }: Header<TData, unknown>): boolean {
  return column.columnDef.enableSorting === true
}

function toggleSorting(column: Column<TData>): void {
  if (column.columnDef.enableSorting === true) {
    column.toggleSorting()
  }
}

function ariaSort(column: Column<TData>) {
  if (isShowSortIcon(column, 'asc')) return 'ascending'
  return isShowSortIcon(column, 'desc') ? 'descending' : undefined
}

function isShowSortIcon(column: Column<TData>, wanted?: SortDirection): boolean {
  const state = column.getIsSorted()

  if (wanted === undefined) {
    return state === false
  } else if (state !== false) {
    const isInverted = column.columnDef.invertSorting ?? false

    // asc === asc
    // desc === desc
    // asc === isInverted && desc
    // desc === isInverted && asc

    if (isInverted) {
      return state !== wanted
    } else {
      return state === wanted
    }
  }

  return false
}
</script>

<template>
  <div
    v-if="!ohneLeiste"
    class="flex flex-wrap items-center gap-2 mb-4 print:hidden"
  >
    <Filter
      v-for="column in searchColumns"
      :key="column.id"
      :column="column"
      class="max-md:w-0 max-md:grow"
    />
    <button
      v-if="istSmartphone"
      type="button"
      class="flex size-11 shrink-0 items-center justify-center gap-1 rounded-lg border border-gray-200 dark:border-gray-700"
      :class="{ 'bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-200': filterOffen || anzahlFilter > 0 }"
      :aria-expanded="filterOffen"
      :aria-label="anzahlFilter > 0 ? `Filter und Sortierung, ${anzahlFilter} gesetzt` : 'Filter und Sortierung'"
      @click="filterOffen = !filterOffen"
    >
      <AdjustmentsHorizontalIcon class="size-5" />
    </button>
    <div
      v-if="!istSmartphone || filterOffen"
      class="flex flex-wrap items-center gap-2 max-md:w-full md:contents"
    >
    <label
      v-if="istSmartphone && sortierbar.length > 0"
      class="flex w-full items-center gap-3 font-medium"
    >
      <span class="shrink-0">Sortieren nach</span>
      <select v-model="sortierung">
        <option value="">Vorgabe</option>
        <template
          v-for="column in sortierbar"
          :key="column.id"
        >
          <option :value="`${column.id}:false`">{{ getColumnLabel(column) }}, aufsteigend</option>
          <option :value="`${column.id}:true`">{{ getColumnLabel(column) }}, absteigend</option>
        </template>
      </select>
    </label>
    <Filter
      v-for="column in visibleButtonColumns"
      :key="column.id"
      :column="column"
    />
    <slot name="filter" />
    <MoreFilters
      v-if="hasOptionalFilters"
      v-model="visibleFilters"
      :columns="buttonColumns"
      @reset="resetFilters"
    />
    <SavedFilters
      v-if="filterColumns.length > 0"
      :table="storageKey"
      :filters="columnFilters"
      @apply="applyFilters"
    />
    <button
      v-if="columnFilters.length > 0"
      type="button"
      class="px-2 py-2 font-medium text-primary-700 dark:text-primary-400 hover:underline"
      @click="table.setColumnFilters([])"
    >
      Filter zurücksetzen
    </button>
    <div class="ml-auto max-md:hidden">
      <ColumnChooser
        :table="table"
        @reset="storedVisibility = {}"
      />
    </div>
    </div>
  </div>

  <div
    v-if="selectedIds.length > 0"
    class="flex flex-wrap items-center gap-2 mb-4 rounded-xl border border-primary-200 bg-primary-50 px-4 py-2 dark:border-primary-800 dark:bg-primary-950"
    role="region"
    aria-label="Auswahl"
  >
    <span
      class="font-medium"
      aria-live="polite"
      >{{ selectedIds.length }} ausgewählt</span
    >
    <button
      type="button"
      class="text-primary-700 dark:text-primary-400 hover:underline"
      @click="clearSelection"
    >
      Aufheben
    </button>
    <div class="ml-auto flex flex-wrap items-center gap-2">
      <slot
        name="selection"
        :ids="selectedIds"
        :clear="clearSelection"
      />
    </div>
  </div>

  <LoadingBar :active="query.isFetching.value" />

  <MobileListe
    v-if="istSmartphone"
    :rows="table.getRowModel().rows"
    :group-title="groupTitle"
    :is-active="isActive"
    :leer="!query.isFetching.value"
    :nur-lesen="nurLesen"
    @click="(row) => emit('click', row)"
  />
  <div
    v-else
    class="overflow-x-auto"
  >
    <table class="w-full">
      <thead>
        <tr
          v-for="(headerGroup, ebene) in table.getHeaderGroups()"
          :key="headerGroup.id"
        >
          <th
            v-if="selectId"
            class="w-10 px-2 py-3 border-b-2 border-gray-300 dark:border-gray-700"
          >
            <input
              type="checkbox"
              aria-label="Alle auf dieser Seite auswählen"
              :checked="table.getIsAllPageRowsSelected()"
              :indeterminate="table.getIsSomePageRowsSelected()"
              @change="table.toggleAllPageRowsSelected()"
            />
          </th>
          <template
            v-for="header in headerGroup.headers"
            :key="header.id"
          >
            <th
              v-if="unref(header.column.columnDef.meta?.hidden) !== true"
              :aria-sort="ariaSort(header.column)"
              :colSpan="header.colSpan"
              :class="
                cn(
                  'text-left font-semibold whitespace-nowrap px-2.5 py-3 border-b-2 border-gray-300 dark:border-gray-700',
                  header.column.columnDef.meta?.class?.header,
                  // Bei Spalten in Gruppen steht die Linie nur unter der letzten Zeile
                  !istLetzteEbene(ebene) && 'border-b-0 pb-0'
                )
              "
              :style="{ width: columnWidth(header.column) }"
            >
              <component
                :is="isSortingEnabled(header) ? 'button' : 'div'"
                v-if="!header.isPlaceholder"
                :type="isSortingEnabled(header) ? 'button' : undefined"
                class="flex flex-row gap-x-2 items-center font-semibold"
                @click="() => toggleSorting(header.column)"
              >
                <FlexRender
                  :render="header.column.columnDef.header"
                  :props="header.getContext()"
                />
                <FunnelIcon
                  v-if="header.column.getIsFiltered()"
                  class="size-4 text-primary-700 dark:text-primary-400"
                />
                <template v-if="isSortingEnabled(header)">
                  <ChevronUpDownIcon
                    v-if="isShowSortIcon(header.column)"
                    class="size-5 text-gray-600 dark:text-gray-400"
                  />
                  <ChevronUpIcon
                    v-if="isShowSortIcon(header.column, 'asc')"
                    class="size-4"
                  />
                  <ChevronDownIcon
                    v-if="isShowSortIcon(header.column, 'desc')"
                    class="size-4"
                  />
                </template>
              </component>
            </th>
          </template>
        </tr>
      </thead>
      <tbody v-if="table.getRowCount() > 0">
        <template
          v-for="(row, index) in table.getRowModel().rows"
          :key="row.id"
        >
          <tr v-if="groupTitle(index) !== undefined">
            <th
              :colspan="infoIndex > 0 ? infoIndex : visibleColumnCount"
              scope="rowgroup"
              class="px-2.5 pt-5 pb-2 text-left text-[16px] font-semibold"
            >
              {{ groupTitle(index) }}
              <span
                v-if="groupInfo && infoIndex <= 0"
                class="ml-3.5 text-[14px] font-normal text-gray-600 dark:text-gray-400"
                >{{ groupInfo(row.original) }}</span
              >
            </th>
            <template v-if="groupInfo && infoIndex > 0">
              <td :class="cn('px-2.5 pt-5 pb-2 font-semibold', table.getColumn(groupInfoSpalte!)?.columnDef.meta?.class?.body)">
                {{ groupInfo(row.original) }}
              </td>
              <td :colspan="visibleColumnCount - infoIndex - 1" />
            </template>
          </tr>
          <tr
            class="transition-colors"
            :class="[
              !nurLesen && 'cursor-pointer',
              row.getIsSelected() || isActive?.(row.original)
                ? 'bg-primary-100 dark:bg-primary-950'
                : ['hover:bg-gray-200 dark:hover:bg-gray-700', index % 2 === 1 && 'bg-gray-50 dark:bg-gray-800'],
            ]"
            @click="emit('click', row.original)"
            @dblclick="emit('dblclick', row.original)"
          >
            <td
              v-if="selectId"
              class="w-10 px-2 py-3"
              @click.stop
            >
              <input
                type="checkbox"
                :aria-label="`Zeile ${index + 1} auswählen`"
                :checked="row.getIsSelected()"
                @change="row.toggleSelected()"
              />
            </td>
            <template
              v-for="cell in row.getVisibleCells()"
              :key="cell.id"
            >
              <td
                v-if="unref(cell.column.columnDef.meta?.hidden) !== true"
                :class="cn('px-2.5 py-3.5', cell.column.columnDef.meta?.class?.body)"
                :style="{ width: columnWidth(cell.column) }"
              >
                <FlexRender
                  :render="cell.column.columnDef.cell"
                  :props="cell.getContext()"
                />
              </td>
            </template>
          </tr>
        </template>
      </tbody>
      <tbody v-else-if="!query.isFetching.value">
        <tr>
          <td
            :colspan="visibleColumnCount"
            class="py-12 space-y-12"
          >
            <p class="font-medium text-2xl text-center">Keine Ergebnisse …</p>
            <img
              :src="illustrationNoData"
              class="mx-auto size-1/4"
            />
          </td>
        </tr>
      </tbody>
      <tfoot v-if="hatFuss">
        <tr
          v-for="footerGroup in table.getFooterGroups().slice(0, 1)"
          :key="footerGroup.id"
        >
          <template
            v-for="header in footerGroup.headers"
            :key="header.id"
          >
            <th
              v-if="unref(header.column.columnDef.meta?.hidden) !== true"
              :colSpan="header.colSpan"
              :class="cn(header.column.columnDef.meta?.class?.footer)"
              :style="{ width: columnWidth(header.column) }"
            >
              <FlexRender
                v-if="!header.isPlaceholder"
                :render="header.column.columnDef.footer"
                :props="header.getContext()"
              />
            </th>
          </template>
        </tr>
      </tfoot>
    </table>
  </div>

  <!-- md:justify-self-end -->
  <div
    v-if="!hidePagination"
    class="flex flex-wrap items-center gap-2 mt-4"
  >
    <Button
      color="secondary"
      title="Neu laden"
      @click="refresh"
    >
      <ArrowPathIcon class="size-4" />
    </Button>

    <Button
      :disabled="!table.getCanPreviousPage() || !query.isSuccess"
      title="Erste Seite"
      @click="table.firstPage()"
    >
      <ChevronDoubleLeftIcon class="size-4" />
    </Button>
    <Button
      :disabled="!table.getCanPreviousPage() || !query.isSuccess"
      title="Vorherige Seite"
      @click="table.previousPage()"
    >
      <ChevronLeftIcon class="size-4" />
    </Button>

    <!-- <Button
        v-for="(button, index) in paginationButtons"
        :key="index"
        :disabled="typeof button === 'symbol'"
        :color="query.data.value.pagination.page + 1 === button ? 'primary' : 'info'"
      >
        <template v-if="typeof button === 'number'">
          {{ button }}
        </template>
        <template v-else>
          <EllipsisHorizontalIcon class="size-4" />
        </template>
      </Button> -->

    <Button
      :disabled="!table.getCanNextPage() || !query.isSuccess.value"
      title="Nächste Seite"
      @click="table.nextPage()"
    >
      <ChevronRightIcon class="size-4" />
    </Button>
    <Button
      :disabled="!table.getCanNextPage() || !query.isSuccess.value"
      title="Letzte Seite"
      @click="table.lastPage()"
    >
      <ChevronDoubleRightIcon class="size-4" />
    </Button>
    <div class="space-x-8 ml-2">
      <span> Seite {{ table.getState().pagination.pageIndex + 1 }} von {{ Math.max(table.getPageCount(), 1) }} </span>
      <span
        >Insgesamt <u>{{ query.data.value.total }}</u>
        {{ (einheit ?? ['Ergebnis', 'Ergebnisse'])[query.data.value.total === 1 ? 0 : 1] }}</span
      >
    </div>
  </div>
</template>
