import { describe, expect, it } from 'vitest'

import { antwort } from './angaben'

const ende = new Date('2027-05-17')
const heute = new Date('2027-03-01')

describe('antwort', () => {
  it('erkennt fehlende Angaben, auch als Auswahl „Keine“', () => {
    const feld = { name: 'Führerscheinklasse', type: 'BASIC_SELECT' as const }
    for (const wert of [undefined, null, '', 'Keine']) expect(antwort(feld, wert, ende, heute).stand).toBe('keine')
    expect(antwort(feld, 'BE', ende, heute)).toMatchObject({ stand: 'vorhanden', text: 'BE' })
  })
  it('verbindet mehrere Antworten', () => {
    const feld = { name: 'Einweisung', type: 'BASIC_MULTI_SELECT' as const }
    expect(antwort(feld, ['VW T5', 'VW T6'], ende, heute)).toMatchObject({ text: 'VW T5, VW T6', werte: ['VW T5', 'VW T6'] })
  })
  it('verlangt, dass ein Nachweis bis zum Ende der Veranstaltung gilt', () => {
    const feld = { name: 'JuLeiCa gültig bis', type: 'BASIC_DATE' as const }
    expect(antwort(feld, '2027-12-31', ende, heute)).toMatchObject({ stand: 'vorhanden', text: 'gültig bis 12/2027' })
    expect(antwort(feld, '2027-04-30', ende, heute)).toMatchObject({ stand: 'abgelaufen', text: 'nur bis 30.04.2027' })
    expect(antwort(feld, '2026-12-31', ende, heute)).toMatchObject({ stand: 'abgelaufen', text: 'abgelaufen' })
  })
})
