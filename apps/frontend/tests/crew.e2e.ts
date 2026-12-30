import { expect, test, type Page } from '@playwright/test'

import { prisma, testNamen } from '@codeanker/api/test'

import { verbindlichAnmelden } from './helpers/anmeldung'
import { eigeneAusschreibung } from './helpers/familie'
import { sessionFor } from './helpers/session'

/** Eigene Veranstaltung mit einer Ausschreibung für die Crew */
async function crewVeranstaltung(name: string) {
  const { gliederungId, veranstaltung } = await eigeneAusschreibung(name)
  const { id: veranstaltungId, meldebeginn, meldeschluss, beginn } = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: veranstaltung },
  })
  const { id } = await prisma.unterveranstaltung.create({
    data: {
      type: 'CREW',
      maxTeilnehmende: 20,
      teilnahmegebuehr: 0,
      veroeffentlicht: true,
      meldebeginn,
      meldeschluss,
      veranstaltungId,
      gliederungId,
      customFields: { create: { name: 'Führerschein', type: 'BASIC_INPUT', required: true, crewSpalte: true, positions: ['PUBLIC_ANMELDUNG'] } },
    },
  })
  await prisma.mahlzeit.create({ data: { type: 'ABENDESSEN', date: beginn, veranstaltungId } })
  await prisma.customField.create({
    data: { name: 'Kann dein Kind schwimmen?', type: 'BASIC_INPUT', required: true, veranstaltungId, positions: ['PUBLIC_ANMELDUNG'] },
  })
  return { veranstaltungId, gliederungId, ausschreibungId: id }
}

const waehle = async (page: Page, feld: RegExp, wert: string | RegExp) => {
  await page.getByRole('button', { name: feld }).click()
  await page.getByRole('option', { name: wert }).click()
}

test('Meldet sich ohne Login für die Crew an und steht danach in den Anmeldungen', async ({ page }) => {
  const { ausschreibungId } = await crewVeranstaltung('crew-anmeldung')
  await page.goto(`/ausschreibung/${ausschreibungId}/anmeldung`)
  await page.getByLabel('Vorname').first().fill('Meike')
  await page.getByLabel('Nachname').first().fill('Neumann')
  const geburtsdatum = page.getByLabel('Geburtsdatum')
  await geburtsdatum.fill('03.02.1996')
  await geburtsdatum.press('Enter')
  await geburtsdatum.press('Escape')
  await waehle(page, /Geschlecht/, 'Weiblich')
  await page.getByRole('button', { name: 'Trage sie von Hand ein.' }).click()
  await page.getByLabel('Straße').last().fill('Seestraße')
  await page.getByLabel('Hausnummer').fill('12')
  await page.getByLabel('Postleitzahl').last().fill('24340')
  await page.getByLabel(/^Ort/).fill('Eckernförde')
  await page.getByLabel('Deine E-Mail-Adresse').fill('crew-anmeldung@e2e.example.org')
  await page.getByLabel('Deine Telefonnummer').fill('0151 00000000')
  const kontakt = page.getByLabel('Vorname').last()
  await kontakt.fill('Uwe')
  await page.getByLabel('Nachname').last().fill('Neumann')
  await page.getByLabel('Telefon').last().fill('0151 00000001')

  await page.getByRole('button', { name: 'Weiter zum Zeitraum' }).click()
  await waehle(page, /Ungefähre Ankunft/, '18 Uhr')
  await page.getByRole('button', { name: 'Weiter zur Verpflegung' }).click()
  await page.getByRole('radio', { name: 'Vegetarisch' }).check()
  await page.getByRole('button', { name: 'Weiter zum Einsatz' }).click()
  await expect(page.getByLabel('Kann dein Kind schwimmen?')).toHaveCount(0)
  await page.getByLabel('Führerschein').fill('BE')
  await page.getByRole('button', { name: 'Weiter zum Prüfen' }).click()
  await expect(page.getByText('18 Uhr')).toBeVisible()
  await verbindlichAnmelden(page)

  await expect(async () => {
    const anmeldung = await prisma.anmeldung.findFirstOrThrow({
      where: { unterveranstaltungId: ausschreibungId },
      include: { customFieldValues: true },
    })
    expect(anmeldung).toMatchObject({ status: 'OFFEN', ankunft: '18:00' })
    expect(anmeldung.customFieldValues).toHaveLength(1)
  }).toPass()
})

test.describe('Als System Admin', () => {
  test.use({ storageState: sessionFor('admin') })

  test('Zieht einen Balken kürzer und findet die Person in allen Reitern', async ({ page }) => {
    const { veranstaltungId, gliederungId, ausschreibungId } = await crewVeranstaltung('crew-planung')
    const { beginn, ende } = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId } })
    const naechte = Math.round((ende.getTime() - beginn.getTime()) / 86_400_000)
    const { id } = await prisma.anmeldung.create({
      data: {
        status: 'BESTAETIGT',
        anreise: beginn,
        abreise: ende,
        uebernachtungsTage: Array.from({ length: naechte }, (_, i) => new Date(beginn.getTime() + i * 86_400_000)),
        unterveranstaltung: { connect: { id: ausschreibungId } },
        person: {
          create: {
            firstname: 'Bente',
            lastname: 'Neumann',
            email: 'bente@e2e.example.org',
            telefon: '0151 00000000',
            birthday: new Date('1996-02-03'),
            gliederung: { connect: { id: gliederungId } },
          },
        },
      },
    })
    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/crew`)
    const balken = page.getByRole('button', { name: /^Bente Neumann, .*, ändern$/ })
    const vorher = (await balken.boundingBox())!
    const breite = vorher.width / naechte

    // Das Ende des Balkens eine Nacht nach vorne ziehen
    const y = vorher.y + vorher.height / 2
    await page.mouse.move(vorher.x + vorher.width - 4, y)
    await page.mouse.down()
    await page.mouse.move(vorher.x + vorher.width - breite / 2, y, { steps: 4 })
    await page.mouse.move(vorher.x + vorher.width - breite * 1.5, y, { steps: 4 })
    await page.mouse.up()
    await expect(async () => {
      const gespeichert = await prisma.anmeldung.findUniqueOrThrow({ where: { id } })
      expect(gespeichert.uebernachtungsTage).toHaveLength(naechte - 1)
    }).toPass()

    for (const [reiter, text] of [
      ['Betten', 'Für die Crew ist noch kein Zimmer vorgesehen.'],
      ['Mahlzeiten', 'Bente Neumann'],
      ['Angaben', 'Führerschein'],
    ] as const) {
      await page.getByRole('link', { name: reiter }).click()
      await expect(page.getByText(text).first()).toBeVisible()
    }
  })

  test('Bietet T-Shirts an, bestellt, gibt aus und verkauft', async ({ page }) => {
    const { veranstaltungId, ausschreibungId, gliederungId } = await crewVeranstaltung('tshirts')
    const menue = page.getByRole('navigation').first()

    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/einstellungen/t-shirts`)
    await expect(menue.getByRole('link', { name: 'Crew' })).toBeVisible()
    await expect(menue.getByRole('link', { name: 'T-Shirts' })).toHaveCount(0)
    await page.getByRole('switch', { name: 'Bei dieser Veranstaltung T-Shirts anbieten' }).click()
    const schluss = page.getByLabel('Bestellschluss')
    await schluss.click()
    await page.locator('.dp__today').click()
    await page.getByLabel('Freier Verkauf vor Ort').press('Control+a')
    await page.getByLabel('Freier Verkauf vor Ort').pressSequentially('19')
    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByText('T-Shirts gespeichert')).toBeVisible()

    const { id: tshirtGroesseId } = await prisma.tshirtGroesse.findFirstOrThrow({ where: { veranstaltungId, name: 'M' } })
    await prisma.anmeldung.create({
      data: {
        status: 'BESTAETIGT',
        tshirtBestellt: true,
        tshirtGroesse: { connect: { id: tshirtGroesseId } },
        unterveranstaltung: { connect: { id: ausschreibungId } },
        person: {
          create: {
            firstname: 'Bente',
            lastname: 'Neumann',
            email: 'bente@e2e.example.org',
            telefon: '0151 00000000',
            birthday: new Date('1996-02-03'),
            gliederung: { connect: { id: gliederungId } },
          },
        },
      },
    })

    await menue.getByRole('link', { name: 'T-Shirts' }).click()
    const reserve = page.getByLabel('Reserve in M', { exact: true })
    await reserve.fill('2')
    await reserve.press('Enter')
    await expect(page.getByRole('row', { name: /^M / })).toContainText('3')
    await page.getByRole('button', { name: 'Bestellte Menge eintragen' }).click()
    const bestellung = page.getByRole('dialog', { name: 'Bestellte Menge eintragen' })
    await expect(bestellung.getByText('3 Stück')).toBeVisible()
    await bestellung.getByRole('button', { name: 'Speichern' }).click()
    await expect(bestellung).toBeHidden()

    await page.getByRole('link', { name: 'Ausgabe' }).click()
    await page.getByRole('checkbox', { name: /CREW/ }).click()
    await expect(page.getByText('1 von 1 Gruppen haben ihre T-Shirts, 1 von 1 Stück')).toBeVisible()

    await page.getByRole('link', { name: 'Bestand' }).click()
    await page.getByRole('button', { name: 'Verkauf eintragen' }).first().click()
    const verkauf = page.getByRole('dialog', { name: 'Verkauf eintragen' })
    // Mehr als frei ist, lässt sich nicht eintragen
    await verkauf.getByLabel('Verkaufte Menge je Größe: M', { exact: true }).fill('5')
    await expect(verkauf.getByText('38,00 €')).toBeVisible()
    await verkauf.getByRole('button', { name: 'Speichern' }).click()
    await expect(verkauf).toBeHidden()
    await expect(page.getByRole('row', { name: /^M / })).toContainText('keine frei')
  })
})

test.describe('Als Admin einer Gliederung', () => {
  test.use({ storageState: sessionFor('gliederung') })

  test('Kommt weder an die Crew-Planung noch an die T-Shirts', async ({ page }) => {
    const { id } = await prisma.veranstaltung.findFirstOrThrow({ where: { name: testNamen.veranstaltung } })
    for (const seite of ['crew', 't-shirts', 'einstellungen/t-shirts']) {
      await page.goto(`/verwaltung/veranstaltung/${id}/${seite}`)
      await expect(page.getByRole('heading', { name: 'Diese Seite gibt es hier nicht' })).toBeVisible()
    }
  })
})
