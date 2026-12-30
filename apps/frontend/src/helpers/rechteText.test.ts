import { describe, expect, it } from 'vitest'

import { rechteText } from './rechteText'

describe('rechteText', () => {
  it('fasst die Rolle Küche zusammen', () => {
    expect(rechteText(['verpflegung.ansehen', 'verpflegung.bearbeiten', 'programm.ansehen', 'exporte.ansehen'])).toEqual([
      { erlaubt: true, text: 'Verpflegung bearbeiten' },
      { erlaubt: true, text: 'Programm sowie Listen und Exporte ansehen' },
      { erlaubt: false, text: 'Keine Anmeldungen, Adressen, Telefonnummern oder Gesundheitsangaben' },
    ])
  })

  it('nennt Einzelrechte und lässt weg, was die Person sehen darf', () => {
    expect(rechteText(['anmeldungen.ansehen', 'anmeldungen.entscheiden', 'exporte.ansehen', 'exporte.adressen'])).toEqual([
      { erlaubt: true, text: 'Anmeldungen sowie Listen und Exporte ansehen' },
      { erlaubt: true, text: 'Zusätzlich: Bestätigen und ablehnen, Dateien mit Adressen herunterladen' },
      { erlaubt: false, text: 'Keine Telefonnummern oder Gesundheitsangaben' },
    ])
  })

  it('zeigt mit Gesundheitsangaben keine Einschränkung bei Kontaktdaten', () => {
    expect(rechteText(['anmeldungen.ansehen', 'gesundheit.ansehen'])).toEqual([
      { erlaubt: true, text: 'Anmeldungen sowie Gesundheit und Notfallkontakte ansehen' },
    ])
  })
})
