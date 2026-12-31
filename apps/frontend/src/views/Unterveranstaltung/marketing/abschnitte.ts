import { farbweltNamen, stilNamen, zeichnungNamen, type Gestaltung } from '@/components/oeffentlich/gestaltung'
import type { Marketingseite } from '@/composables/useMarketing'

export const abschnitte = [
  { id: 'gestaltung', name: 'Gestaltung' },
  { id: 'kopfbereich', name: 'Kopfbereich' },
  { id: 'beschreibung', name: 'Beschreibung' },
  { id: 'gruende', name: 'Drei Gründe' },
  { id: 'fragen', name: 'Fragen & Antworten' },
  { id: 'kontakt', name: 'Kontakt' },
] as const

export type AbschnittId = (typeof abschnitte)[number]['id']

type Stand = Pick<
  Marketingseite,
  'gestaltung' | 'landingSettings' | 'heroImages' | 'faqs' | 'kontaktName' | 'kontaktTelefon' | 'ohneText'
>

/** In einer Zeile, zum Beispiel „Gezeichnet, Farbwelt Wald, Zeltlager“ */
const gestaltungText = ({ seitenstil, farbwelt, zeichnung }: Gestaltung) =>
  [
    stilNamen[seitenstil],
    `Farbwelt ${farbweltNamen[farbwelt]}`,
    ...(seitenstil === 'GEZEICHNET' ? [zeichnungNamen[zeichnung]] : []),
  ].join(', ')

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
    gestaltung: { text: gestaltungText(seite.gestaltung), vollstaendig: true },
    kopfbereich: {
      text: kopf ?? (seite.heroImages.length > 0 ? 'Titel, Untertitel und Bilder' : 'Titel und Untertitel, noch ohne Bilder'),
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
