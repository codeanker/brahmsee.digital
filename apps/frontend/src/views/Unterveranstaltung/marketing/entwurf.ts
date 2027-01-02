import type { Marketing } from '@/components/oeffentlich/marketing'
import type { Marketingseite } from '@/composables/useMarketing'

/** Alle Texte der Seite, die sich hier bearbeiten lassen. Fragen speichern sich einzeln. */
export function toEntwurf({ landingSettings: texte, heroImages, kontaktName, kontaktTelefon, ohneText }: Marketingseite) {
  const gruende = texte?.miscellaneousItems.map(({ title, content, zeichnung }) => ({ title, content, zeichnung })) ?? []
  // Ohne Gründe steht dort noch nichts, die ersten sollen gleich erscheinen
  const miscellaneousVisible = gruende.length === 0 || !!texte?.miscellaneousVisible
  // Drei Plätze sind immer da, leere werden nicht gespeichert
  while (gruende.length < 3) gruende.push({ title: '', content: '', zeichnung: null })
  return {
    /** Leer gilt die Vorgabe der Hauptveranstaltung */
    seitenstil: texte?.seitenstil ?? null,
    farbwelt: texte?.farbwelt ?? null,
    zeichnung: texte?.zeichnung ?? null,
    heroTitle: texte?.heroTitle ?? '',
    heroSubtitle: texte?.heroSubtitle ?? '',
    bilder: heroImages.map(({ fileId, name }) => ({ fileId, name: name ?? '' })),
    eventDetailsTitle: texte?.eventDetailsTitle ?? '',
    eventDetailsContent: ohneText ? '' : (texte?.eventDetailsContent ?? ''),
    miscellaneousTitle: texte?.miscellaneousTitle ?? '',
    miscellaneousSubtitle: texte?.miscellaneousSubtitle ?? '',
    miscellaneousVisible,
    gruende,
    faqVisible: texte?.faqVisible ?? false,
    faqEmail: texte?.faqEmail ?? '',
    kontaktName: kontaktName ?? '',
    kontaktTelefon: kontaktTelefon ?? '',
    instagramUrl: texte?.instagramUrl ?? '',
    facebookUrl: texte?.facebookUrl ?? '',
  }
}

export type Entwurf = ReturnType<typeof toEntwurf>

export const toPatch = ({ gruende, ...entwurf }: Entwurf) => ({
  ...entwurf,
  gruende: gruende.filter(({ title }) => title.trim() !== ''),
})

/** Die eigene Auswahl aus dem Entwurf, leere Felder nehmen die Vorgabe der Hauptveranstaltung */
export function gestaltungVon({ gestaltungVorgabe }: Marketingseite, entwurf: Entwurf): Marketing['gestaltung'] {
  return {
    seitenstil: entwurf.seitenstil ?? gestaltungVorgabe.seitenstil,
    farbwelt: entwurf.farbwelt ?? gestaltungVorgabe.farbwelt,
    zeichnung: entwurf.zeichnung ?? gestaltungVorgabe.zeichnung,
  }
}

/** Ohne eigene Auswahl passt die Zeichnung eines Grundes zur Zeichnung der Seite */
function zeichnungVon(
  { gruendeNachZeichnung }: Marketingseite,
  eigene: Marketing['gruende'][number]['zeichnung'] | null,
  position: number,
  seite: Marketing['gestaltung']['zeichnung']
) {
  const vorgaben = gruendeNachZeichnung[seite]
  return eigene ?? vorgaben[position % vorgaben.length] ?? vorgaben[0]
}

/** Zeichnungen der drei Gründe im Formular. Leere Gründe stehen nicht auf der Seite und zählen deshalb nicht mit. */
export function zeichnungenVon(seite: Marketingseite, entwurf: Entwurf) {
  const { zeichnung } = gestaltungVon(seite, entwurf)
  return entwurf.gruende.map((grund, index) => {
    const davor = entwurf.gruende.slice(0, index).filter(({ title }) => title.trim() !== '').length
    return zeichnungVon(seite, grund.zeichnung, davor, zeichnung)
  })
}

/** Die Seite, wie sie mit dem Entwurf aussehen würde. `urls` sind die Adressen der Bilder je Datei. */
export function toVorschau(seite: Marketingseite, entwurf: Entwurf, urls: Record<string, string>): Marketing {
  const { gruende, bilder, kontaktName, kontaktTelefon, seitenstil, farbwelt, zeichnung, ...texte } = toPatch(entwurf)
  const gestaltung = gestaltungVon(seite, entwurf)
  return {
    ...seite,
    kontaktName,
    kontaktTelefon,
    gestaltung,
    gruende: gruende.map((grund, position) => ({
      ...grund,
      zeichnung: zeichnungVon(seite, grund.zeichnung, position, gestaltung.zeichnung),
    })),
    heroImages: bilder.map(({ fileId, name }) => ({ name, url: urls[fileId] ?? '' })),
    landingSettings: {
      ...(seite.landingSettings ?? {
        instagramVisible: null,
        facebookVisible: null,
      }),
      ...texte,
    },
  }
}
