import { getJwt } from './session'

/** Adresse einer Datei zum Herunterladen. Angaben ohne Wert fallen weg. */
export function exportLink(pfad: string, angaben: Record<string, string | undefined> = {}) {
  const params = new URLSearchParams({ jwt: getJwt() ?? '' })
  for (const [name, wert] of Object.entries(angaben)) if (wert !== undefined) params.set(name, wert)
  return `/api/export/${pfad}?${params.toString()}`
}
