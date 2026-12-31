import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'

const css = readFileSync(fileURLToPath(new URL('./farbwelten.css', import.meta.url)), 'utf8')
const farben = (auswahl: string) => {
  const block = css.split(`${auswahl}{`)[1]!.split('}')[0]!
  return Object.fromEntries([...block.matchAll(/--([\w]+):([^;]+);/g)].map(([, name, wert]) => [name!, wert!]))
}
const rgb = (farbe: string) => [1, 3, 5].map((stelle) => parseInt(farbe.slice(stelle, stelle + 2), 16))
const hell = (kanaele: number[]) => {
  const [r, g, b] = kanaele.map((wert) => {
    const anteil = wert / 255
    return anteil <= 0.04045 ? anteil / 12.92 : ((anteil + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const kontrast = (text: number[], grund: number[]) => {
  const [dunkel, licht] = [hell(text), hell(grund)].sort((a, b) => a - b)
  return (licht! + 0.05) / (dunkel! + 0.05)
}

/** Himmel an einer Stelle, der Verlauf endet bei 62 % der Höhe */
const himmel = (welt: Record<string, string>, hoehe: number) => {
  const unten = Math.min(1, hoehe / 0.62)
  const [oben, ende] = [rgb(welt.sk1!), rgb(welt.sk2!)]
  return oben.map((wert, index) => wert + (ende[index]! - wert) * unten)
}

const weiss = [255, 255, 255]
const gray600 = rgb('#475569')
const gray700 = rgb('#334155')

describe.each(['wald', 'kueste', 'herbst', 'abend', 'winter'])('Farbwelt %s: Text ist lesbar', (name) => {
  const tag = farben(`.farbwelt-${name}`)
  const nacht = { ...tag, ...farben(`.farbwelt-${name} .nacht,.farbwelt-${name}.nacht`) }

  test.each([
    ['weißer Text auf Knöpfen', weiss, rgb(tag.btn!)],
    ['Links auf Weiß', rgb(tag.btn!), weiss],
    ['Links auf hellem Grund', rgb(tag.btn!), rgb(tag.li!)],
    ['Text auf hellem Grund', gray700, rgb(tag.li!)],
    ['kleiner Text auf hellem Grund', gray600, rgb(tag.li!)],
    ['Knopf im Kopfbereich', rgb(tag.hbt!), rgb(tag.hb!)],
    ['Titel auf dunklem Grund', weiss, rgb(tag.dk!)],
    ['Text auf dunklem Grund', rgb(tag.dkm!), rgb(tag.dk!)],
  ])('%s', (_, text, grund) => {
    expect(kontrast(text, grund)).toBeGreaterThanOrEqual(4.5)
  })

  // Der Text im Kopfbereich endet spätestens bei 415 von 900 px, dort beginnt die Landschaft
  test.each([0, 0.1, 0.2, 0.3, 0.4, 0.46])('Titel und Untertitel vor dem Himmel bei Höhe %s', (hoehe) => {
    expect(kontrast(rgb(tag.ink!), himmel(tag, hoehe))).toBeGreaterThanOrEqual(4.5)
    expect(kontrast(rgb(tag.hs!), himmel(tag, hoehe))).toBeGreaterThanOrEqual(4.5)
    expect(kontrast(weiss, himmel(nacht, hoehe))).toBeGreaterThanOrEqual(4.5)
    expect(kontrast(rgb(nacht.hs!), himmel(nacht, hoehe))).toBeGreaterThanOrEqual(4.5)
  })
})

describe('Grundfarbe der Formulare', () => {
  const formular = readFileSync(fileURLToPath(new URL('./farbwelten-formular.css', import.meta.url)), 'utf8')
  test.each(['wald', 'kueste', 'herbst', 'abend', 'winter'])('passt in der Farbwelt %s zu Knopf und hellem Grund', (name) => {
    const tag = farben(`.farbwelt-${name}`)
    const block = formular.split(`.farbwelt-${name} {`)[1]!.split('}')[0]!
    const stufen = Object.fromEntries(
      [...block.matchAll(/--primary-(\d+): ([\d ]+);/g)].map(([, stufe, wert]) => [stufe!, wert!.split(' ').map(Number)])
    )
    expect(Object.keys(stufen)).toHaveLength(11)
    expect(stufen[700]).toEqual(rgb(tag.btn!))
    expect(stufen[100]).toEqual(rgb(tag.li!))
    for (const stufe of [600, 700, 800, 900]) {
      expect(kontrast(weiss, stufen[stufe]!)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
