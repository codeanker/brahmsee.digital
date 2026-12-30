import type { Rechnungsempfaenger } from '@prisma/client'

import { dayjs } from '@codeanker/helpers'

import type { Betraege } from './rechnen.js'

/** Spalten der Datei für das Rechnungsprogramm. Reihenfolge und Namen gibt das Programm vor. */
export const rechnungsspalten = [
  'Mitgliedsnummer',
  'Datensatztyp',
  'Rechnungsinkrement',
  'Rechnungsbezeichnung',
  'Datum',
  'Positionsinkrement',
  'Positionsbezeichnung',
  'Positionsbeschreibung',
  'Menge',
  'Einzelpreis(Brutto)',
  'Inkasso',
  'Zustellung',
  'Zahlungsziel',
  'Intervall',
  'Termin',
  'Fälligkeit',
  'Ende',
  'Mwst',
  'Rechnungsvermerk',
  'Spendenfähig',
  'Spendenart',
  'Buchhaltungskonto',
  'Steuerschlüssel',
  'Kostenstelle',
  'Auswertungskennziffer',
  'Nachlass',
  'Nachlassgrund',
  'Empfänger-Email',
  'Zusatzinformationen',
] as const

type Spalte = (typeof rechnungsspalten)[number]
export type Rechnungszeile = Record<Spalte, string>

/** Excel führt Text aus, der wie eine Formel beginnt. Beträge mit Minus bleiben, wie sie sind. */
const ohneFormel = (wert: string) => (/^[=+@\t\r]|^-(?![\d.,]+$)/.test(wert) ? `'${wert}` : wert)

function feld(wert: string) {
  const text = ohneFormel(wert)
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export const alsCsv = (zeilen: readonly Rechnungszeile[]) =>
  '\uFEFF' +
  [rechnungsspalten.join(';'), ...zeilen.map((zeile) => rechnungsspalten.map((spalte) => feld(zeile[spalte])).join(';'))].join(
    '\r\n'
  )

export type Exportposition = Pick<Betraege, 'beitrag' | 'storno' | 'tshirt'> & {
  anmeldungId: string | null
  person: string
  email: string
  mitgliedsnummer: string | null
  gliederungName: string
  gliederungEdv: string
  gliederungEmail: string | null
}

type Lauf = {
  empfaenger: Rechnungsempfaenger
  rechnungsdatum: Date
  zahlungsziel: number
  buchhaltungskonto: string | null
  kostenstelle: string | null
}

const euro = (cent: number) => (cent / 100).toFixed(2).replace('.', ',')

/** Je Empfänger eine Rechnung, gleiche Beträge stehen als Menge in einer Position */
export function rechnungszeilen(lauf: Lauf, veranstaltung: string, positionen: readonly Exportposition[]): Rechnungszeile[] {
  const datum = dayjs(lauf.rechnungsdatum).format('DD.MM.YYYY')
  const faellig = dayjs(lauf.rechnungsdatum).add(lauf.zahlungsziel, 'day').format('DD.MM.YYYY')
  const jeGliederung = lauf.empfaenger === 'GLIEDERUNG'
  const empfaenger = new Map<string, Exportposition[]>()
  for (const position of positionen) {
    const schluessel = jeGliederung ? position.gliederungEdv : (position.anmeldungId ?? `${position.person} ${position.email}`)
    empfaenger.set(schluessel, [...(empfaenger.get(schluessel) ?? []), position])
  }

  return Array.from(empfaenger.values()).flatMap((liste, i) => {
    const [erste] = liste
    if (erste === undefined) return []
    const gruppen = (['beitrag', 'storno', 'tshirt'] as const).flatMap((art) => {
      const mengen = new Map<number, number>()
      for (const { [art]: betrag } of liste) if (betrag !== 0) mengen.set(betrag, (mengen.get(betrag) ?? 0) + 1)
      const name = { beitrag: 'Teilnahmebeitrag', storno: 'Storno', tshirt: 'T-Shirt' }[art]
      return Array.from(mengen, ([betrag, menge]) => ({ betrag, menge, name: betrag < 0 ? `Gutschrift ${name}` : name }))
    })
    return gruppen.map(
      ({ betrag, menge, name }, j): Rechnungszeile => ({
        Mitgliedsnummer: jeGliederung ? erste.gliederungEdv : (erste.mitgliedsnummer ?? ''),
        Datensatztyp: '2',
        Rechnungsinkrement: String(i + 1),
        Rechnungsbezeichnung: veranstaltung.slice(0, 70),
        Datum: datum,
        Positionsinkrement: String(j + 1),
        Positionsbezeichnung: `${name} ${veranstaltung}`.slice(0, 70),
        Positionsbeschreibung: '',
        Menge: String(menge),
        'Einzelpreis(Brutto)': euro(betrag),
        Inkasso: '2',
        Zustellung: '2',
        Zahlungsziel: '',
        Intervall: '0',
        Termin: datum,
        Fälligkeit: faellig,
        Ende: '31.12.2099',
        Mwst: '0',
        Rechnungsvermerk: '',
        Spendenfähig: '0',
        Spendenart: '',
        Buchhaltungskonto: lauf.buchhaltungskonto ?? '',
        Steuerschlüssel: '',
        Kostenstelle: lauf.kostenstelle ?? '',
        Auswertungskennziffer: '',
        Nachlass: '',
        Nachlassgrund: '',
        'Empfänger-Email': (jeGliederung ? erste.gliederungEmail : erste.email) ?? '',
        Zusatzinformationen: '',
      })
    )
  })
}
