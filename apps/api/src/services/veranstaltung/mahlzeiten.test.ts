import { describe, expect, it } from 'vitest'

import { getMahlzeiten } from './mahlzeiten.js'

const datum = (tag: string) => new Date(`2027-05-${tag}`)

describe('getMahlzeiten', () => {
  it('liefert für vier Tage neun Mahlzeiten', () => {
    const mahlzeiten = getMahlzeiten(datum('14'), datum('17'), ['FRUEHSTUECK', 'MITTAGESSEN', 'ABENDESSEN'])
    expect(mahlzeiten).toHaveLength(9)
    expect(mahlzeiten[0]).toEqual({ type: 'ABENDESSEN', date: datum('14') })
    expect(mahlzeiten.at(-1)).toEqual({ type: 'MITTAGESSEN', date: datum('17') })
  })

  it('berücksichtigt nur ausgewählte Mahlzeiten', () => {
    expect(getMahlzeiten(datum('14'), datum('17'), ['ABENDESSEN'])).toHaveLength(3)
  })

  it('kennt an einem einzelnen Tag nur das Mittagessen', () => {
    expect(getMahlzeiten(datum('14'), datum('14'), ['FRUEHSTUECK', 'MITTAGESSEN', 'ABENDESSEN'])).toEqual([
      { type: 'MITTAGESSEN', date: datum('14') },
    ])
  })
})
