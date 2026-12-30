/** Wofür eine Rolle gelten kann */
export const geltungen = [
  {
    value: 'VERANSTALTUNG' as const,
    label: 'Veranstaltung',
    description: 'Beim Vergeben wählst du eine oder mehrere Veranstaltungen.',
  },
  { value: 'GLIEDERUNG' as const, label: 'Gliederung', description: 'Nur Daten der gewählten Gliederung.' },
  { value: 'PLATTFORM' as const, label: 'Gesamte Plattform', description: 'Alle Veranstaltungen und Stammdaten.' },
]

export const geltungText = (geltung: (typeof geltungen)[number]['value']) =>
  geltungen.find(({ value }) => value === geltung)!.label

/** Zwei Rollen gehören fest zur Anwendung. Sie lassen sich nur ansehen. */
export const festeRollen = {
  'system-admin': {
    name: 'System Admin',
    beschreibung: 'Alles, auch Rollen und Accounts',
    geltung: 'Gesamte Plattform',
    hinweis: 'System Admins dürfen alles. Vergeben wird das im Account der Person.',
  },
  benutzer: {
    name: 'Benutzer',
    beschreibung: 'Eigene Anmeldungen und Tickets',
    geltung: 'Eigene Daten',
    hinweis: 'Das hat jeder Account, auch ohne weitere Rolle.',
  },
} as const
