// Ältere Einträge stehen noch auf Englisch in der Datenbank
const oldTexts: Record<string, string> = {
  'account was activated': 'Account aktiviert',
  'account was created via db seeder': 'Account angelegt',
  'anmeldung created via db seeder': 'Anmeldung eingegangen',
  'email confirmation requested': 'Bestätigung der E-Mail angefordert',
  'gliederung list created via db seeder': 'Gliederungen eingelesen',
  'hostname list created via db seeder': 'Adressen der Webseiten eingelesen',
  'kreditinstitute list created via db seeder': 'Kreditinstitute eingelesen',
  'new public registration': 'Anmeldung eingegangen',
  'password changed': 'Passwort geändert',
  'person created via public registration': 'Person über das Anmeldeformular angelegt',
  'registration approved': 'Anmeldung bestätigt',
  'registration canceled': 'Anmeldung storniert',
  'registration rejected': 'Anmeldung abgelehnt',
  'veranstaltung created via db seeder': 'Veranstaltung angelegt',
}

/** Beschreibung einer aufgezeichneten Aktivität auf Deutsch */
export function activityText(description: string | null): string {
  if (description === null) return 'Geändert'
  return oldTexts[description] ?? description
}
