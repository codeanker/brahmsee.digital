import { loggedInAccount } from '@/composables/useAuthentication'
import type { Recht } from '@codeanker/api'

/** Ein Recht oder `*`, wenn irgendeine Rolle genügt. Entschieden wird immer auf dem Server, hier geht es um die Anzeige. */
export type RechtOderIrgendeins = Recht | '*'

export type RechteOrt = { veranstaltungId?: string; gliederungId?: string }

function ziele(recht: RechtOderIrgendeins) {
  return (loggedInAccount.value?.zugriffe ?? [])
    .filter(({ rechte }) => (recht === '*' ? rechte.length > 0 : rechte.includes(recht)))
    .map(({ ziel }) => ziel)
}

/** Hat der Account das Recht irgendwo? */
export const darfIrgendwo = (recht: RechtOderIrgendeins) => ziele(recht).length > 0

/** Hat der Account das Recht für die gesamte Plattform? */
export const darfPlattform = (recht: RechtOderIrgendeins) => ziele(recht).some(({ art }) => art === 'plattform')

/** Hat der Account das Recht in einer Gliederung? */
export const darfInGliederung = (recht: RechtOderIrgendeins) => ziele(recht).some(({ art }) => art === 'gliederung')

/** Hat der Account das Recht für die Veranstaltung oder für die Gliederung, die in ihr ausrichtet? */
export function darf(recht: RechtOderIrgendeins, { veranstaltungId, gliederungId }: RechteOrt) {
  return ziele(recht).some(
    (ziel) =>
      ziel.art === 'plattform' ||
      (ziel.art === 'veranstaltung' && ziel.veranstaltungId === veranstaltungId) ||
      (ziel.art === 'gliederung' && ziel.gliederungId === gliederungId)
  )
}

/** Rollen und Accounts pflegt nur der System Admin */
export const istSystemAdmin = () => loggedInAccount.value?.role === 'ADMIN'

/** Nur eigene Anmeldungen und Tickets, keine Rolle in der Verwaltung */
export const istTeilnehmend = () => !darfIrgendwo('*')

/**
 * Sieht der Account die ganze Veranstaltung oder nur die Ausschreibung seiner Gliederung? Solange die Veranstaltung
 * noch nicht geladen ist, zählt, ob es überhaupt eine Rolle für Veranstaltungen gibt.
 */
export function verwaltetVeranstaltung(veranstaltungId: string | undefined) {
  if (veranstaltungId === undefined) return ziele('*').some(({ art }) => art !== 'gliederung')
  return darf('*', { veranstaltungId })
}
