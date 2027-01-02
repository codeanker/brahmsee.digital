import { computed, useId } from 'vue'

/**
 * Kennung, über die Beschriftung und Feld zusammengehören. Sie ist je Feld eindeutig, damit gleich beschriftete Felder
 * auf der Seite und in einem Fenster nicht verwechselt werden.
 */
export function useFeldId(props: { id?: string }) {
  const eigene = useId()
  return computed(() => props.id || eigene)
}
