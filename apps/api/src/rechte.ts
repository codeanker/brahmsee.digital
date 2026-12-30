/**
 * Der Katalog der Rechte. Rollen speichern nur die Schlüssel, geprüft wird auf dem Server mit `util/zugriff.ts`.
 * Die Datei hängt von nichts ab, weil das Frontend sie mitbenutzt.
 */

type Einzelrecht = { key: string; label: string }

type Bereich = {
  key: string
  label: string
  /** Was der Bereich umfasst */
  text?: string
  einzelrechte?: readonly Einzelrecht[]
  /** Wirkt nur mit einer Rolle für die gesamte Plattform */
  nurPlattform?: true
  /** Hat nur der System Admin, in Rollen nicht wählbar */
  gesperrt?: true
}

type Gruppe = { label: string; bereiche: readonly Bereich[] }

export const rechtegruppen = [
  {
    label: 'In der Veranstaltung',
    bereiche: [
      {
        key: 'anmeldungen',
        label: 'Anmeldungen',
        text: 'Name, Gliederung, Status',
        einzelrechte: [
          { key: 'entscheiden', label: 'Bestätigen und ablehnen' },
          { key: 'abmelden', label: 'Abmelden und Storno ändern' },
        ],
      },
      { key: 'crew', label: 'Crew', text: 'Zeiträume, Betten, Nachweise' },
      {
        key: 'gesundheit',
        label: 'Gesundheit und Notfallkontakte',
        text: 'Unverträglichkeiten, Medikamente, Telefonnummern',
      },
      { key: 'ausschreibungen', label: 'Ausschreibungen und Marketingseiten' },
      { key: 'programm', label: 'Programm' },
      { key: 'unterbringung', label: 'Unterbringung' },
      { key: 'verpflegung', label: 'Verpflegung', text: 'Mengen und Essensformen' },
      { key: 'tshirts', label: 'T-Shirts' },
      { key: 'anwesenheit', label: 'Anwesenheit' },
      {
        key: 'emails',
        label: 'E-Mails',
        text: 'An Teilnehmende und Crew schreiben',
        einzelrechte: [
          { key: 'senden', label: 'E-Mails versenden' },
          { key: 'vorlagen', label: 'Aussehen und Vorlagen ändern' },
        ],
      },
      {
        key: 'finanzen',
        label: 'Finanzen',
        text: 'Kalkulation, Belege, Reisekosten, Kasse, Abrechnung',
        einzelrechte: [
          { key: 'freigeben', label: 'Auslagen und Reisekosten freigeben' },
          { key: 'saetze', label: 'Sätze für Reisekosten ändern' },
          { key: 'festschreiben', label: 'Abrechnungslauf festschreiben' },
          { key: 'kalkulation', label: 'Kalkulation freigeben' },
        ],
      },
      { key: 'kiosk', label: 'Kiosk' },
      {
        key: 'exporte',
        label: 'Listen und Exporte',
        einzelrechte: [{ key: 'adressen', label: 'Dateien mit Adressen herunterladen' }],
      },
      { key: 'einstellungen', label: 'Einstellungen', text: 'Felder, Bedingungen, Storno-Regeln' },
    ],
  },
  {
    label: 'Verwaltung',
    bereiche: [
      { key: 'personen', label: 'Personen' },
      { key: 'stammdaten', label: 'Gliederungen, Orte und Zelte' },
      { key: 'accounts', label: 'Accounts, Rollen und Berechtigungen', text: 'Nur für System Admin', gesperrt: true },
      { key: 'aktivitaet', label: 'Aktivität', text: 'Wer hat was geändert', nurPlattform: true },
    ],
  },
] as const satisfies readonly Gruppe[]

type AlleBereiche = (typeof rechtegruppen)[number]['bereiche'][number]
type EinzelrechtVon<B> = B extends { key: infer K extends string; einzelrechte: readonly { key: infer E extends string }[] }
  ? `${K}.${E}`
  : never

export type BereichKey = AlleBereiche['key']
export type Stufe = 'ansehen' | 'bearbeiten'
export type Recht = `${BereichKey}.${Stufe}` | EinzelrechtVon<AlleBereiche>

export const bereiche: readonly (Bereich & { key: BereichKey })[] = rechtegruppen.flatMap(
  (gruppe): readonly (Bereich & { key: BereichKey })[] => gruppe.bereiche
)

/** Alles, was eine Rolle enthalten kann. `accounts` fehlt, das hat nur der System Admin. */
export const waehlbareRechte: readonly Recht[] = bereiche
  .filter(({ gesperrt }) => !gesperrt)
  .flatMap(({ key, einzelrechte = [] }) =>
    ['ansehen', 'bearbeiten', ...einzelrechte.map((recht) => recht.key)].map((name) => `${key}.${name}` as Recht)
  )

export const alleRechte: readonly Recht[] = [...waehlbareRechte, 'accounts.ansehen', 'accounts.bearbeiten']

const bekannt = new Set<string>(waehlbareRechte)

/**
 * Bringt gespeicherte Rechte in eine gültige Form: Unbekanntes fällt weg, „bearbeiten“ schließt „ansehen“ ein, und
 * Einzelrechte gelten nur in Bereichen, die man ansehen darf.
 */
export function ordneRechte(gespeichert: readonly string[]): Recht[] {
  const menge = new Set(gespeichert.filter((recht) => bekannt.has(recht)))
  for (const { key } of bereiche) {
    if (menge.has(`${key}.bearbeiten`)) menge.add(`${key}.ansehen`)
  }
  return waehlbareRechte.filter((recht) => menge.has(recht) && menge.has(`${recht.split('.')[0]}.ansehen`))
}

export function stufeVon(rechte: readonly string[], bereich: BereichKey): Stufe | undefined {
  if (rechte.includes(`${bereich}.bearbeiten`)) return 'bearbeiten'
  return rechte.includes(`${bereich}.ansehen`) ? 'ansehen' : undefined
}

/** Feste Schlüssel der Rollen, auf die sich der Code verlässt. Angelegt werden sie in der Migration. */
export const ROLLE_GLIEDERUNG_ADMIN = '01980000-0000-7000-8000-000000000009'
export const ROLLE_BETREUUNG = '01980000-0000-7000-8000-000000000010'
