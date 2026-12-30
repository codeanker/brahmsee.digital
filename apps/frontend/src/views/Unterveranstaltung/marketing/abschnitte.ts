import type { Marketingseite } from '@/composables/useMarketing'

export const abschnitte = [
  { id: 'kopfbereich', name: 'Kopfbereich' },
  { id: 'beschreibung', name: 'Beschreibung' },
  { id: 'gruende', name: 'Drei Gründe' },
  { id: 'fragen', name: 'Fragen & Antworten' },
  { id: 'kontakt', name: 'Kontakt' },
] as const

export type AbschnittId = (typeof abschnitte)[number]['id']

type Stand = Pick<
  Marketingseite,
  'landingSettings' | 'heroImages' | 'faqs' | 'kontaktName' | 'kontaktTelefon' | 'ohneText'
>

const anzahl = (zahl: number, eine: string, viele: string) => `${zahl} ${zahl === 1 ? eine : viele}`

function fehlt(angaben: [string, unknown][]) {
  const leer = angaben.filter(([, wert]) => !wert).map(([name]) => name)
  if (leer.length === 0) return undefined
  return leer.length === 1 ? `${leer[0]} fehlt` : `${leer.slice(0, -1).join(', ')} und ${leer.at(-1)} fehlen`
}

/** Was in jedem Abschnitt steht und ob noch etwas fehlt */
export function abschnittStand(seite: Stand): Record<AbschnittId, { text: string; vollstaendig: boolean }> {
  const texte = seite.landingSettings
  const gruende = texte?.miscellaneousItems.length ?? 0
  const kategorien = Object.values(seite.faqs)
  const fragen = kategorien.flat().length

  const kopf = fehlt([
    ['Titel', texte?.heroTitle],
    ['Untertitel', texte?.heroSubtitle],
  ])
  const kontakt = fehlt([
    ['Name', seite.kontaktName],
    ['E-Mail', texte?.faqEmail],
    ['Telefonnummer', seite.kontaktTelefon],
  ])
  return {
    kopfbereich: {
      text: kopf ?? (seite.heroImages.length > 0 ? 'Titel, Untertitel und Bild' : 'Titel und Untertitel, mit Bildern vom Brahmsee'),
      vollstaendig: kopf === undefined,
    },
    beschreibung: { text: seite.ohneText ? 'Text fehlt' : 'Text zur Fahrt', vollstaendig: !seite.ohneText },
    gruende: { text: `${Math.min(gruende, 3)} von 3 ausgefüllt`, vollstaendig: gruende >= 3 },
    fragen: {
      text:
        fragen === 0
          ? 'Noch keine Fragen'
          : `${anzahl(fragen, 'Frage', 'Fragen')} in ${anzahl(kategorien.length, 'Kategorie', 'Kategorien')}`,
      vollstaendig: fragen > 0,
    },
    kontakt: { text: kontakt ?? 'Name, E-Mail und Telefonnummer', vollstaendig: kontakt === undefined },
  }
}
