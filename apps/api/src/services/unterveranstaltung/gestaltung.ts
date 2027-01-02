import { Farbwelt, GrundZeichnung, Seitenstil, Zeichnung, type UnterveranstaltungType, type VeranstaltungArt } from '@prisma/client'
import z from 'zod'

/** Aussehen der öffentlichen Seiten: Marketingseite, Anmeldung und Programm */
export type Gestaltung = { seitenstil: Seitenstil; farbwelt: Farbwelt; zeichnung: Zeichnung }

/** Eine eigene Auswahl. Leere Felder nehmen die Vorgabe der nächsten Stufe. */
export type EigeneGestaltung = { [feld in keyof Gestaltung]: Gestaltung[feld] | null }

/** Für `select`, bei der Hauptveranstaltung und bei der Marketingseite */
export const gestaltungSelect = { seitenstil: true, farbwelt: true, zeichnung: true } as const

/** Zum Speichern, `null` nimmt die Vorgabe */
export const gestaltungSchema = {
  seitenstil: z.nativeEnum(Seitenstil).nullable(),
  farbwelt: z.nativeEnum(Farbwelt).nullable(),
  zeichnung: z.nativeEnum(Zeichnung).nullable(),
}

const nachArt = (farbwelt: Farbwelt, zeichnung: Zeichnung): Gestaltung => ({
  seitenstil: 'GEZEICHNET',
  farbwelt,
  zeichnung,
})

/** Letzte Stufe, wenn weder die Marketingseite noch die Hauptveranstaltung etwas gewählt hat */
export const gestaltungNachArt: Record<VeranstaltungArt, Gestaltung> = {
  KINDER_FAMILIEN: nachArt('WALD', 'ZELTLAGER'),
  JUGEND: nachArt('ABEND', 'FEST'),
  CREW: nachArt('HERBST', 'ZELTLAGER'),
  LEHRGANG: nachArt('HERBST', 'HAUS'),
  VERBAND: nachArt('KUESTE', 'HAUS'),
  SONSTIGE: nachArt('KUESTE', 'WASSER'),
}

/** Zeichnungen der Gründe ohne eigene Auswahl, passend zur Zeichnung der Seite */
export const gruendeNachZeichnung: Record<Zeichnung, [GrundZeichnung, GrundZeichnung, GrundZeichnung]> = {
  ZELTLAGER: ['SEE', 'ZELT', 'LAGERFEUER'],
  WASSER: ['SEE', 'RETTUNGSRING', 'LAGERFEUER'],
  HAUS: ['LERNEN', 'GRUPPE', 'HAUS'],
  FEST: ['MUSIK', 'GRUPPE', 'ESSEN'],
}

export function loeseGestaltung(eigene: EigeneGestaltung | null | undefined, vorgabe: Gestaltung): Gestaltung {
  return {
    seitenstil: eigene?.seitenstil ?? vorgabe.seitenstil,
    farbwelt: eigene?.farbwelt ?? vorgabe.farbwelt,
    zeichnung: eigene?.zeichnung ?? vorgabe.zeichnung,
  }
}

/** Was für alle Ausschreibungen einer Veranstaltung gilt. Die Seite der Crew nimmt ohne Auswahl die Vorgabe der Art „Crew“. */
export function gestaltungDerVeranstaltung(
  veranstaltung: EigeneGestaltung & { art: VeranstaltungArt },
  type: UnterveranstaltungType = 'GLIEDERUNG'
) {
  return loeseGestaltung(veranstaltung, gestaltungNachArt[type === 'CREW' ? 'CREW' : veranstaltung.art])
}

/** Mehr als drei Gründe beginnen wieder bei der ersten Zeichnung */
export function zeichnungDesGrundes(eigene: GrundZeichnung | null, position: number, seite: Zeichnung) {
  const vorgaben = gruendeNachZeichnung[seite]
  return eigene ?? vorgaben[position % vorgaben.length] ?? vorgaben[0]
}
