import { describe, expect, it } from 'vitest'

import { programmAlsKalender } from './kalender'

const punkt = {
  id: 'a1',
  name: 'Spiele, Basteln; Singen',
  description: 'Erste Zeile\nZweite Zeile',
  location: 'Große Wiese',
  startingAt: new Date('2027-05-15T08:00:00Z'),
  endingAt: new Date('2027-05-15T10:00:00Z'),
}

describe('programmAlsKalender', () => {
  it('schreibt jeden Programmpunkt als Termin in Weltzeit', () => {
    const datei = programmAlsKalender('Testlager', [punkt])
    expect(datei).toContain('DTSTART:20270515T080000Z\r\nDTEND:20270515T100000Z')
    expect(datei).toContain('SUMMARY:Spiele\\, Basteln\\; Singen')
    expect(datei).toContain('DESCRIPTION:Erste Zeile\\nZweite Zeile')
    expect(datei.match(/BEGIN:VEVENT/g)).toHaveLength(1)
  })

  it('bricht lange Zeilen um, ohne Zeichen zu verlieren', () => {
    const name = 'Übernachtung '.repeat(20).trim()
    const datei = programmAlsKalender('Testlager', [{ ...punkt, name }])
    for (const zeile of datei.split('\r\n')) expect(new TextEncoder().encode(zeile).length).toBeLessThanOrEqual(75)
    expect(datei.replace(/\r\n /g, '')).toContain(`SUMMARY:${name}`)
  })
})
