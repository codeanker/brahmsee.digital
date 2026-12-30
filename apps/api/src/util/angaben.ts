import { hatRechtFuer, type Actor } from './zugriff.js'

/** Woran sich entscheidet, welche Angaben einer Anmeldung der Account sieht */
type Herkunft = { accountId?: string | null; veranstaltungId: string; gliederungId: string }

/**
 * Gesundheit umfasst Unverträglichkeiten, Notfallkontakte und Telefonnummern. E-Mail und Anschrift sieht, wer
 * Anmeldungen bearbeitet, Dateien mit Adressen laden oder die Gesundheitsangaben ansehen darf. Die eigenen
 * Anmeldungen zeigen immer alles.
 */
export function sichtbareAngaben(actor: Actor, { accountId, ...ziel }: Herkunft) {
  const eigene = accountId === actor.accountId
  const gesundheit = eigene || hatRechtFuer(actor, 'gesundheit.ansehen', ziel)
  const kontakt =
    gesundheit || hatRechtFuer(actor, 'anmeldungen.bearbeiten', ziel) || hatRechtFuer(actor, 'exporte.adressen', ziel)
  return { gesundheit, kontakt }
}

type Geschuetzt = {
  email?: string
  telefon?: string
  address?: unknown
  nahrungsmittelIntoleranzen?: unknown[]
  weitereIntoleranzen?: unknown[]
  notfallkontakte?: unknown[]
}

/** Leert die Angaben, die der Account nicht sehen darf. Es bleiben nur Felder, die abgefragt wurden. */
export function verdeckeAngaben<T extends Geschuetzt>(person: T, sichtbar: { gesundheit: boolean; kontakt: boolean }): T {
  const leer: Geschuetzt = {
    ...(sichtbar.kontakt ? {} : { email: '', address: null }),
    ...(sichtbar.gesundheit
      ? {}
      : { telefon: '', nahrungsmittelIntoleranzen: [], weitereIntoleranzen: [], notfallkontakte: [] }),
  }
  return { ...person, ...Object.fromEntries(Object.entries(leer).filter(([feld]) => feld in person)) }
}
