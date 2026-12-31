import { expect, test, type Page } from '@playwright/test'

import { prisma } from '@codeanker/api/test'
import { dayjs } from '@codeanker/helpers'

import { eigeneAusschreibung } from './helpers/familie'

const farbwelten = ['WALD', 'KUESTE', 'HERBST', 'ABEND', 'WINTER'] as const
const zeichnungen = ['ZELTLAGER', 'WASSER', 'HAUS', 'FEST'] as const

type Seite = Parameters<typeof prisma.unterveranstaltungLandingSettings.create>[0]['data']

async function marketingseite(name: string, seite: Partial<Seite> = {}, zeitraum?: Parameters<typeof eigeneAusschreibung>[1]) {
  const ausschreibung = await eigeneAusschreibung(name, zeitraum)
  await prisma.unterveranstaltungLandingSettings.create({
    data: {
      unterveranstaltungId: ausschreibung.id,
      heroTitle: 'Ein Wochenende auf dem Wasser',
      heroSubtitle: 'Segeln, Kanu und Rettungsübungen für Jugendliche',
      eventDetailsTitle: 'Darum geht es',
      eventDetailsContent: '<p>Baden und zelten</p>',
      miscellaneousVisible: true,
      miscellaneousItems: { create: [1, 2, 3].map((nummer) => ({ title: `Grund ${nummer}`, content: 'Text', position: nummer })) },
      ...seite,
    } as Seite,
  })
  return ausschreibung
}

async function oeffnen(page: Page, id: string) {
  await page.goto(`/ausschreibung/${id}`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('.kopf [data-motiv] svg')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Himmelskörper, Wolken, Vögel und Lichterschein dürfen hinter dem Text stehen, alles andere nicht */
function messen(page: Page) {
  return page.evaluate(() => {
    const himmel = /--(so|wk2?|star|glow|glut|in)\b|url\(/
    const zeichnung = document.querySelector('.kopf [data-motiv] svg')!
    const elemente = Array.from(document.querySelectorAll('.kopf h1, .kopftext > p, .kopftext > a'))
    // Bei Text zählt jede Zeile für sich, beim Knopf die ganze Fläche
    const zeilen = elemente.flatMap((element) => {
      if (element.tagName === 'A') return [element.getBoundingClientRect()]
      const auswahl = document.createRange()
      auswahl.selectNodeContents(element)
      return Array.from(auswahl.getClientRects())
    })
    const punkte = zeilen.flatMap(({ left, top, width, height }) => {
      const [spalten, reihen] = [Math.ceil(width / 6), Math.ceil(height / 6)]
      return Array.from(
        { length: (spalten + 1) * (reihen + 1) },
        (_, nummer) =>
          new DOMPoint(
            left + ((nummer % (spalten + 1)) / spalten) * width,
            top + (Math.floor(nummer / (spalten + 1)) / reihen) * height
          )
      )
    })
    const formen = Array.from(
      zeichnung.querySelectorAll<SVGGraphicsElement>('path, ellipse, circle, rect, polygon')
    ).filter((form) => !form.closest('defs'))
    const davor = formen.filter((form) => {
      if (himmel.test(form.outerHTML)) return false
      const flaeche = form.getBoundingClientRect()
      const nah = punkte.filter(
        ({ x, y }) => x >= flaeche.left && x <= flaeche.right && y >= flaeche.top && y <= flaeche.bottom
      )
      if (nah.length === 0 || !(form instanceof SVGGeometryElement)) return false
      const lage = form.getScreenCTM()!.inverse()
      return nah.some((punkt) => {
        const stelle = punkt.matrixTransform(lage)
        return form.isPointInStroke(stelle) || (form.getAttribute('fill') !== 'none' && form.isPointInFill(stelle))
      })
    })
    return {
      texte: elemente.length,
      formen: formen.length,
      ueberdeckt: davor.map((form) => form.outerHTML.slice(0, 160)),
      groessen: formen.flatMap((form) => {
        const { width, height } = form.getBoundingClientRect()
        return [width, height]
      }),
    }
  })
}

for (const zeichnung of zeichnungen) {
  test(`Zeichnung ${zeichnung} bleibt in allen Farbwelten unter dem Text und auf breiten Bildschirmen gleich groß`, async ({
    page,
  }) => {
    const { id } = await marketingseite(`kopf-${zeichnung}`)
    for (const farbwelt of farbwelten) {
      await prisma.unterveranstaltungLandingSettings.update({
        where: { unterveranstaltungId: id },
        data: { farbwelt, zeichnung },
      })
      await page.setViewportSize({ width: 1440, height: 900 })
      await oeffnen(page, id)
      const vorher = await messen(page)
      expect(vorher.texte).toBe(3)
      expect(vorher.formen).toBeGreaterThan(50)
      expect(vorher.ueberdeckt).toEqual([])
      for (const width of [1920, 2560]) {
        await page.setViewportSize({ width, height: 900 })
        const breit = await messen(page)
        expect(breit.ueberdeckt).toEqual([])
        expect(breit.groessen).toHaveLength(vorher.groessen.length)
        const abweichung = Math.max(...breit.groessen.map((wert, index) => Math.abs(wert - vorher.groessen[index]!)))
        expect(abweichung).toBeLessThan(0.1)
      }
    }
  })
}

test('Langer Titel macht den Kopfbereich höher, nichts ragt über den Rand', async ({ page }) => {
  const { id } = await marketingseite('langer-titel', {
    heroTitle: 'Landeskindertreffen am Brahmsee mit Floßbau, Geländespiel und Nachtwanderung '.repeat(3).slice(0, 200),
  })
  for (const width of [390, 768, 1440, 2560]) {
    await page.setViewportSize({ width, height: 900 })
    await oeffnen(page, id)
    const masse = await page.evaluate(() => {
      const knopf = document.querySelector('.kopftext > a')!.getBoundingClientRect()
      const zeichnung = document.querySelector('.kopf [data-motiv]')!.getBoundingClientRect()
      return {
        ueber: document.documentElement.scrollWidth - innerWidth,
        abstand: zeichnung.bottom - knopf.bottom,
      }
    })
    expect(masse.ueber).toBeLessThanOrEqual(0)
    expect(masse.abstand).toBeGreaterThanOrEqual(width < 768 ? 440 : 485)
  }

  for (const zeichnung of zeichnungen) {
    await prisma.unterveranstaltungLandingSettings.update({
      where: { unterveranstaltungId: id },
      data: { zeichnung },
    })
    for (const width of [360, 390, 430]) {
      await page.setViewportSize({ width, height: 844 })
      await oeffnen(page, id)
      expect((await messen(page)).ueberdeckt).toEqual([])
    }
  }
})

test('Abschnitte ohne Inhalt fehlen samt Sprungmarke, geladen wird nur eine Zeichnung', async ({ page }) => {
  const geladen = new Set<string>()
  page.on('request', (request) => {
    const datei = /(zeltlager|wasser|haus|fest)-(breit|schmal)/.exec(request.url())
    if (datei) geladen.add(datei[0])
  })
  const { id } = await marketingseite('leer', {
    farbwelt: 'KUESTE',
    zeichnung: 'WASSER',
    miscellaneousItems: undefined,
    eventDetailsContent: '',
  })
  await oeffnen(page, id)
  await expect(page.locator('[data-motiv=WASSER] svg')).toHaveCount(2)
  expect([...geladen]).toEqual(['wasser-breit'])
  await expect(page.getByRole('navigation', { name: 'Auf dieser Seite' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Drei Gründe' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Häufig gestellte Fragen' })).toHaveCount(0)
})

test('Geschlossene Anmeldung zeigt den Grund und keinen Knopf', async ({ page }) => {
  const { id } = await marketingseite('geschlossen', {}, { meldeschluss: dayjs().subtract(1, 'day').toDate() })
  await oeffnen(page, id)
  await expect(page.getByText('Der Meldeschluss war am')).toBeVisible()
  await expect(page.getByRole('link', { name: /anmelden/i })).toHaveCount(0)
  await expect(page.getByText(/Plätze? frei/)).toHaveCount(0)

  await prisma.unterveranstaltung.update({
    where: { id },
    data: { meldeschluss: dayjs().add(5, 'days').toDate(), maxTeilnehmende: 0 },
  })
  await oeffnen(page, id)
  await expect(page.getByText('Alle Plätze sind vergeben.')).toBeVisible()
})

test('Sprungmarken und Fragen gehen mit der Tastatur, der Fokus ist zu sehen', async ({ page }) => {
  const { id } = await marketingseite('tastatur', { faqVisible: true })
  const fragen = [
    ['Anreise', 'Gibt es einen Bus?', '<p>Ja, ab Hafen</p>'],
    ['Gepäck', 'Was ziehe ich an?', '<p>Etwas Warmes</p>'],
  ] as const
  for (const [position, [kategorie, question, answer]] of fragen.entries()) {
    await prisma.faq.create({
      data: {
        question,
        answer,
        position,
        category: { create: { name: kategorie, unterveranstaltungId: id } },
        unterveranstaltung: { connect: { id } },
      },
    })
  }
  await oeffnen(page, id)

  const marke = page.getByRole('navigation', { name: 'Auf dieser Seite' }).getByRole('link', { name: 'Fragen' })
  await marke.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Häufig gestellte Fragen' })).toBeInViewport()

  // Die erste Frage steht offen da
  await expect(page.getByText('Ja, ab Hafen')).toBeVisible()
  await expect(page.getByText('Etwas Warmes')).toBeHidden()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Gibt es einen Bus?' })).toBeFocused()
  await page.keyboard.press('Tab')
  const frage = page.getByRole('button', { name: 'Was ziehe ich an?' })
  await expect(frage).toBeFocused()
  await expect(frage).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Etwas Warmes')).toBeVisible()
  await expect(frage).toHaveAttribute('aria-expanded', 'true')
})

test('Schlichte Fassung zeigt denselben Inhalt ohne Zeichnungen', async ({ page }) => {
  const zeichnungenGeladen: string[] = []
  page.on('request', (request) => {
    if (/(zeltlager|wasser|haus|fest|wolken|streifen)-(breit|schmal)|rund-/.test(request.url())) {
      zeichnungenGeladen.push(request.url())
    }
  })
  const { id } = await marketingseite('schlicht', { seitenstil: 'SCHLICHT', farbwelt: 'HERBST' })
  await page.goto(`/ausschreibung/${id}`)
  const titel = page.getByRole('heading', { level: 1, name: 'Ein Wochenende auf dem Wasser' })
  await expect(titel).toBeVisible()
  await expect(page.getByText('Baden und zelten')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Grund 3' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Jetzt anmelden' }).first()).toHaveCSS('background-color', 'rgb(154, 52, 18)')
  await expect(page.locator('[data-motiv]')).toHaveCount(0)
  expect(zeichnungenGeladen).toEqual([])

  // Ohne Foto nimmt der Text die ganze Breite ein
  expect((await titel.boundingBox())!.width).toBeGreaterThan(1000)
  for (const width of [390, 768, 1024, 2560]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  }
})
