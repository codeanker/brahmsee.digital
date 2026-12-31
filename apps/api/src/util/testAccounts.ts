/**
 * Erfundene Accounts für die Tests, einer je Rolle.
 */
export const testPassword = 'Testpasswort-2026!'

export const testAccounts = {
  admin: { email: 'admin@e2e.example.org', firstname: 'Ada', lastname: 'Adminsen' },
  gliederung: { email: 'gliederung@e2e.example.org', firstname: 'Gero', lastname: 'Gliedermann' },
  fremdeGliederung: { email: 'fremd@e2e.example.org', firstname: 'Frida', lastname: 'Fremdling' },
  // Hat keine Gliederung, nur die Rolle „Anmeldebüro“ in der Veranstaltung der Tests
  anmeldebuero: { email: 'buero@e2e.example.org', firstname: 'Bruno', lastname: 'Bürovogt' },
  teilnehmer: { email: 'teilnehmer@e2e.example.org', firstname: 'Tilda', lastname: 'Teilnehmer' },
  // Gehörte bei der vergangenen Veranstaltung zur Crew und darf Reisekosten abrechnen
  crew: { email: 'crew@e2e.example.org', firstname: 'Cleo', lastname: 'Crewmann' },
} as const

export type TestAccount = keyof typeof testAccounts
