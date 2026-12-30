import type { FilterOption } from '@tanstack/vue-table'

export const vorhandenOptions: FilterOption[] = [
  { label: 'Vorhanden', value: 'vorhanden' },
  { label: 'Fehlt', value: 'fehlt' },
]

export function toOption({ id, name, count }: { id: string; name: string; count: number }): FilterOption {
  return { value: id, label: name, count }
}

/** Auswahl aus einem Mapping der API, z.B. `roleMapping` */
export function mappingOptions(mapping: Record<string, { human: string }>): FilterOption[] {
  return Object.entries(mapping).map(([value, { human }]) => ({ value, label: human }))
}
