import { onScopeDispose } from 'vue'

/**
 * Öffentliche Seiten mit Farbwelt haben keine dunkle Ansicht. Die Klasse steht am Dokument, solange die Seite offen ist,
 * damit auch Menüs und Fenster hell sind, die außerhalb der Seite liegen.
 */
export function useHelleSeite() {
  document.documentElement.classList.add('hell')
  onScopeDispose(() => document.documentElement.classList.remove('hell'))
}
