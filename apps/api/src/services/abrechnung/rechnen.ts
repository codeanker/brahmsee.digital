import type { AnmeldungStatus, LaufAenderung, StornoBezug } from '@prisma/client'

import { formatCent, stornoBetrag, stornoWert, tageVorher, type StornoRegeln } from '@codeanker/helpers'

/** Was eine Person zu zahlen hat, in Cent */
export type Betraege = { beitrag: number; storno: number; tshirt: number; tshirtStueck: number }

export const keineBetraege: Betraege = { beitrag: 0, storno: 0, tshirt: 0, tshirtStueck: 0 }

export const zusammen = ({ beitrag, storno, tshirt }: Pick<Betraege, 'beitrag' | 'storno' | 'tshirt'>) => beitrag + storno + tshirt

export type AbrechnungRegeln = StornoRegeln & { stornoBezug: StornoBezug; stornoTshirtVoll: boolean; beginn: Date; meldeschluss: Date }

export type AnspruchAngaben = {
  status: AnmeldungStatus
  /** Beitrag der Ausschreibung */
  beitrag: number
  beitragAbweichend: number | null
  abgemeldetAm: Date | null
  stornoAbweichend: number | null
  tshirtBestellt: boolean
  tshirtPreis: number
}

/** Storno nach der Staffel der Veranstaltung */
export function stornoNachRegel(beitrag: number, abgemeldetAm: Date, regeln: AbrechnungRegeln) {
  const tage = tageVorher(regeln.stornoBezug === 'BEGINN' ? regeln.beginn : regeln.meldeschluss, abgemeldetAm)
  const wert = stornoWert(regeln, tage)
  return {
    tage,
    betrag: stornoBetrag(beitrag, regeln.stornoEinheit, wert),
    regel: regeln.stornoEinheit === 'PROZENT' ? `${wert} % Storno` : `${formatCent(wert)} Storno`,
  }
}

/** Was die Person nach dem heutigen Stand insgesamt schuldet. Zu zahlen ist erst nach der Bestätigung. */
export function rechneAnspruch(anmeldung: AnspruchAngaben, regeln: AbrechnungRegeln) {
  const { status, abgemeldetAm, beitragAbweichend, stornoAbweichend, tshirtBestellt, tshirtPreis } = anmeldung
  const voll = beitragAbweichend ?? anmeldung.beitrag
  if (status === 'BESTAETIGT') {
    return {
      beitrag: voll,
      storno: 0,
      tshirt: tshirtBestellt ? tshirtPreis : 0,
      tshirtStueck: tshirtBestellt && tshirtPreis > 0 ? 1 : 0,
      regel: 'voller Beitrag',
      nachRegel: anmeldung.beitrag,
      abweichend: beitragAbweichend !== null && beitragAbweichend !== anmeldung.beitrag,
      tage: null,
    }
  }
  // Ohne Abmeldedatum war die Anmeldung nie bestätigt
  if (status !== 'STORNIERT' || abgemeldetAm === null) {
    return { ...keineBetraege, regel: 'kein Beitrag', nachRegel: 0, abweichend: false, tage: null }
  }
  const { tage, betrag, regel } = stornoNachRegel(voll, abgemeldetAm, regeln)
  const tshirt = tshirtBestellt && regeln.stornoTshirtVoll
  return {
    beitrag: 0,
    storno: stornoAbweichend ?? betrag,
    tshirt: tshirt ? tshirtPreis : 0,
    tshirtStueck: tshirt && tshirtPreis > 0 ? 1 : 0,
    regel,
    nachRegel: betrag,
    abweichend: stornoAbweichend !== null && stornoAbweichend !== betrag,
    tage,
  }
}

export const minus = (a: Betraege, b: Betraege): Betraege => ({
  beitrag: a.beitrag - b.beitrag,
  storno: a.storno - b.storno,
  tshirt: a.tshirt - b.tshirt,
  tshirtStueck: a.tshirtStueck - b.tshirtStueck,
})

export const plus = (a: Betraege, b: Betraege): Betraege => ({
  beitrag: a.beitrag + b.beitrag,
  storno: a.storno + b.storno,
  tshirt: a.tshirt + b.tshirt,
  tshirtStueck: a.tshirtStueck + b.tshirtStueck,
})

/** Unterschied zu den festgeschriebenen Läufen. Ohne Unterschied steht die Person nicht im Lauf. */
export function rechneAenderung(
  status: AnmeldungStatus,
  anspruch: Betraege,
  bisher: Betraege | undefined,
  ersterLauf: boolean
): ({ art: LaufAenderung } & Betraege) | null {
  const unterschied = minus(anspruch, bisher ?? keineBetraege)
  if (unterschied.beitrag === 0 && unterschied.storno === 0 && unterschied.tshirt === 0) return null
  const neu = bisher === undefined || zusammen(bisher) === 0
  const art =
    status !== 'BESTAETIGT' ? 'ABMELDUNG' : ersterLauf ? 'ANMELDUNG' : neu ? 'NACHMELDUNG' : 'KORREKTUR'
  return { art, ...unterschied }
}

type Position = { art: LaufAenderung; gruppe: string } & Pick<Betraege, 'beitrag' | 'storno' | 'tshirt'>

/** Summen unter einem Lauf und die Zahl der Rechnungen und Gutschriften, die daraus werden */
export function fasseZusammen(positionen: readonly Position[]) {
  const summe = (liste: readonly Position[], feld: 'beitrag' | 'storno' | 'tshirt') => liste.reduce((n, p) => n + p[feld], 0)
  const je = new Map<string, number>()
  for (const position of positionen) je.set(position.gruppe, (je.get(position.gruppe) ?? 0) + zusammen(position))
  const betraege = Array.from(je.values())
  return {
    beitraege: summe(
      positionen.filter(({ art }) => art !== 'ABMELDUNG'),
      'beitrag'
    ),
    abgemeldete: summe(
      positionen.filter(({ art }) => art === 'ABMELDUNG'),
      'beitrag'
    ),
    storno: summe(positionen, 'storno'),
    tshirts: summe(positionen, 'tshirt'),
    ergebnis: betraege.reduce((n, betrag) => n + betrag, 0),
    rechnungen: betraege.filter((betrag) => betrag > 0).length,
    gutschriften: betraege.filter((betrag) => betrag < 0).length,
  }
}
