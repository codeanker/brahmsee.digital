/** Erfundene Anmeldung im Keycloak der Entwicklungsumgebung, der in den Tests das ISC vertritt */
export const iscClientId = 'brahmsee.digital'
export const iscPasswort = 'Testpasswort-2026!'
export const iscPersonen = {
  neu: { username: 'isc-neu', email: 'isc.neu@e2e.example.org', firstName: 'Ida', lastName: 'Iscsen' },
  // Die Adresse gehört in den Testdaten schon einem Konto für Teilnehmende
  teilnehmend: { username: 'isc-teil', email: 'teilnehmer@e2e.example.org', firstName: 'Tilda', lastName: 'Teilnehmer' },
}
