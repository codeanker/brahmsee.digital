import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const ordner = (pfad: string) => fileURLToPath(new URL(pfad, import.meta.url))
const vueDateien = (pfad: string) => readdirSync(ordner(pfad)).filter((datei) => datei.endsWith('.vue'))

const seite = vueDateien('./components')
  .map((datei) => readFileSync(ordner(`./components/${datei}`), 'utf8'))
  .join('\n')

test.each(['UIComponents', 'BasicInputs', 'Table'])('Die Seite „Komponenten“ zeigt alles aus %s', (name) => {
  const fehlend = vueDateien(`../../components/${name}`)
    .map((datei) => datei.replace('.vue', ''))
    // Als eigenes Wort, damit „Button“ nicht schon mit „MenuButton“ gefunden ist
    .filter((komponente) => !new RegExp(`\\b${komponente}\\b`).test(seite))
  expect(fehlend).toEqual([])
})

test.each(['SeitenZeichnung', 'RundeZeichnung', 'AnmeldeRahmen'])('Die Seite „Komponenten“ zeigt %s', (komponente) => {
  expect(seite).toContain(`<${komponente}`)
})
