import type { ColumnFiltersState } from '@tanstack/vue-table'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/**
 * Filter einer Tabelle, die in der Adresse stehen, damit andere Seiten auf eine gefilterte Liste verlinken können.
 * Andere Angaben in der Adresse bleiben stehen.
 */
export function useFilterInAdresse(spalten: Record<string, 'text' | 'liste'>) {
  const route = useRoute()
  const router = useRouter()
  return computed<ColumnFiltersState>({
    get: () =>
      Object.entries(spalten).flatMap(([id, art]) => {
        const wert = route.query[id]
        if (typeof wert !== 'string' || wert === '') return []
        return [{ id, value: art === 'liste' ? wert.split(',') : wert }]
      }),
    set: (werte) => {
      const andere = Object.entries(route.query).filter(([id]) => !(id in spalten))
      const neue = werte.map(({ id, value }) => [id, [value].flat().join(',')])
      return router.replace({ query: Object.fromEntries([...andere, ...neue]) })
    },
  })
}
