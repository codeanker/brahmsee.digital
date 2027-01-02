import { onScopeDispose, watch } from 'vue'

import { farbklasse, type Farbwelt } from '@/components/oeffentlich/gestaltung'

/**
 * Öffentliche Seiten haben keine dunkle Ansicht, die Farbwelt bestimmt alle Farben. Beides steht am Dokument, solange die
 * Seite offen ist, damit es auch für Menüs und Fenster gilt, die außerhalb der Seite liegen.
 */
export function useHelleSeite(farbwelt: () => Farbwelt | undefined) {
  const { classList } = document.documentElement
  classList.add('hell')
  onScopeDispose(() => classList.remove('hell'))

  watch(
    farbwelt,
    (neu, _, onCleanup) => {
      if (!neu) return
      classList.add(farbklasse(neu))
      onCleanup(() => classList.remove(farbklasse(neu)))
    },
    { immediate: true }
  )
}
