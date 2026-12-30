<script setup lang="ts" generic="TData extends RowData">
import { ChevronRightIcon } from '@heroicons/vue/24/outline'
import { FlexRender, type Cell, type Column, type MobilPlatz, type Row, type RowData } from '@tanstack/vue-table'
import { unref } from 'vue'

import { getColumnLabel } from './columnLabel'

/** Zeilen einer Tabelle als Liste. Auf dem Smartphone ist für Spalten nebeneinander kein Platz. */
const { rows, groupTitle, isActive, nurLesen } = defineProps<{
  rows: Row<TData>[]
  groupTitle: (index: number) => string | undefined
  isActive?: (row: TData) => boolean
  /** Es wird nicht mehr geladen */
  leer: boolean
  nurLesen?: boolean
}>()

const emit = defineEmits<{ click: [row: TData] }>()

const rechts = ['status', 'aktionen', 'actions']

function vorgabe({ id }: Column<TData>): MobilPlatz | undefined {
  if (id === 'foto') return 'bild'
  return rechts.includes(id) ? 'ende' : undefined
}

function plaetze(row: Row<TData>) {
  const zellen: Record<MobilPlatz, Cell<TData, unknown>[]> = { bild: [], titel: [], text: [], angabe: [], ende: [] }
  for (const cell of row.getAllCells()) {
    const { columnDef } = cell.column
    const mobil = unref(columnDef.meta?.mobil)
    // Spalten nur für das Smartphone sind in der Tabelle verborgen und nennen hier ihren Platz
    const sichtbar = cell.column.getIsVisible() && unref(columnDef.meta?.hidden) !== true
    if (mobil === false || (mobil === undefined && !sichtbar)) continue
    const platz = mobil ?? vorgabe(cell.column) ?? (zellen.titel.length === 0 ? 'titel' : 'angabe')
    // Leere Angaben würden nur Kommas hinterlassen
    const leereAngabe = cell.column.accessorFn && [null, undefined, ''].includes(cell.getValue() as null)
    if (leereAngabe && (platz === 'text' || platz === 'angabe')) continue
    zellen[platz].push(cell)
  }
  return zellen
}
</script>

<template>
  <ul v-if="rows.length > 0">
    <template
      v-for="(row, index) in rows"
      :key="row.id"
    >
      <li
        v-if="groupTitle(index) !== undefined"
        class="pb-1 pt-5 text-base font-semibold first:pt-1"
      >
        {{ groupTitle(index) }}
      </li>
      <li
        v-for="(zellen, eintrag) in [plaetze(row)]"
        :key="`${row.id}-${eintrag}`"
        class="relative flex min-h-[72px] items-center gap-3 border-b border-gray-200 py-3 dark:border-gray-700"
        :class="{ 'bg-primary-100 dark:bg-primary-950': isActive?.(row.original) }"
      >
        <div
          v-for="cell in zellen.bild"
          :key="cell.id"
          class="shrink-0"
        >
          <FlexRender
            :render="cell.column.columnDef.cell"
            :props="cell.getContext()"
          />
        </div>
        <div class="min-w-0 grow">
          <!-- Die Fläche des Knopfs deckt die ganze Zeile ab -->
          <component
            :is="nurLesen ? 'div' : 'button'"
            :type="nurLesen ? undefined : 'button'"
            class="block max-w-full break-words text-left text-lg font-semibold leading-snug after:absolute after:inset-0"
            @click="emit('click', row.original)"
          >
            <FlexRender
              v-for="cell in zellen.titel"
              :key="cell.id"
              :render="cell.column.columnDef.cell"
              :props="cell.getContext()"
            />
          </component>
          <div class="liste-angaben break-words text-slate-600 dark:text-gray-400">
            <span
              v-for="cell in [...zellen.text, ...zellen.angabe]"
              :key="cell.id"
            >
              <template v-if="zellen.angabe.includes(cell)">{{ getColumnLabel(cell.column) }}: </template>
              <FlexRender
                :render="cell.column.columnDef.cell"
                :props="cell.getContext()"
              />
            </span>
          </div>
        </div>
        <div
          v-if="zellen.ende.length > 0"
          class="relative z-10 flex shrink-0 flex-col items-end gap-1"
        >
          <FlexRender
            v-for="cell in zellen.ende"
            :key="cell.id"
            :render="cell.column.columnDef.cell"
            :props="cell.getContext()"
          />
        </div>
        <ChevronRightIcon
          v-if="!nurLesen"
          class="size-5 shrink-0 text-gray-600 dark:text-gray-400"
          aria-hidden="true"
        />
      </li>
    </template>
  </ul>
  <p
    v-else-if="leer"
    class="py-10 text-center text-lg font-medium"
  >
    Keine Ergebnisse
  </p>
</template>

<style scoped>
/* Ein Bedienelement steht in einer eigenen Zeile, davor kein Komma */
.liste-angaben > span:not(:last-child, :has(+ span > [data-eigene-zeile]))::after {
  content: ', ';
}
</style>
