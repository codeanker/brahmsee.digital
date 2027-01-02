import { expect, test, type Page } from '@playwright/test'

import { prisma, testNamen } from '@codeanker/api/test'

import { sessionFor } from './helpers/session'

async function ausschreibungVon(gliederung: string) {
  const { id } = await prisma.unterveranstaltung.findFirstOrThrow({
    where: { gliederung: { name: gliederung }, veranstaltung: { name: testNamen.veranstaltung } },
  })
  return `/unterveranstaltung/${id}`
}

const bereiche = (page: Page) => page.getByRole('navigation', { name: 'Bereiche' })

test.describe('Ausschreibung als Admin', () => {
  test.use({ storageState: sessionFor('admin') })

  test('Übersicht und Bereiche haben eigene Adressen', async ({ page }) => {
    await page.goto(await ausschreibungVon(testNamen.gliederung))
    await expect(page).toHaveURL(/\/uebersicht$/)
    await expect(page.getByRole('heading', { name: testNamen.gliederung, level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Belegung' })).toBeVisible()

    await bereiche(page)
      .getByRole('link', { name: /^Anmeldungen/ })
      .click()
    await expect(page).toHaveURL(/\/anmeldungen$/)
    await expect(page.getByRole('row', { name: /Testkind/ }).first()).toBeVisible()

    await bereiche(page).getByRole('link', { name: 'Marketingseite' }).click()
    await expect(page.getByRole('heading', { name: 'Fragen & Antworten' })).toBeVisible()
    await expect(page.getByRole('switch', { name: 'Seite veröffentlicht' })).toBeChecked()

    await bereiche(page)
      .getByRole('link', { name: /^Dokumente/ })
      .click()
    await expect(page.getByRole('heading', { name: 'Dokument hochladen' })).toBeVisible()

    await bereiche(page)
      .getByRole('link', { name: /^Felder/ })
      .click()
    await expect(page.getByRole('button', { name: 'Eigenes Feld hinzufügen' })).toBeVisible()

    await bereiche(page)
      .getByRole('link', { name: /^Anmeldelinks/ })
      .click()
    await expect(page.getByRole('button', { name: 'Anmeldelink erstellen' })).toBeVisible()
  })

  test('Anmeldelink erstellen und in der Liste finden', async ({ page }) => {
    await page.goto(`${await ausschreibungVon(testNamen.gliederung)}/anmeldelinks`)
    await page.getByRole('button', { name: 'Anmeldelink erstellen' }).click()
    const blende = page.getByRole('dialog', { name: 'Anmeldelink erstellen' })
    await expect(blende.getByRole('button', { name: testNamen.gliederung })).toBeDisabled()
    await blende.getByLabel('Bemerkung').fill('Geschwisterkind, nachträglich')
    await blende.getByRole('button', { name: 'Link erstellen' }).click()
    await expect(blende.getByRole('textbox', { name: 'Anmeldelink' })).toHaveValue(/\?token=/)

    await page.reload()
    const zeile = page.getByRole('row', { name: /Geschwisterkind/ })
    await expect(zeile).toContainText('Offen')
    await expect(zeile.getByRole('button', { name: /Link kopieren/ })).toBeVisible()
    await expect(bereiche(page).getByRole('link', { name: /^Anmeldelinks/ })).toContainText('1')
  })

  test('Exportieren bietet die Listen dieser Ausschreibung an', async ({ page }) => {
    await page.goto(await ausschreibungVon(testNamen.gliederung))
    await page.getByRole('button', { name: 'Exportieren' }).press('Enter')
    const href = await page.getByRole('menuitem', { name: 'Teilnehmendenliste' }).getAttribute('href')
    const response = await page.request.get(href!)
    expect(response.ok()).toBe(true)
  })
})

test.describe('Ausschreibung als Gliederung', () => {
  test.use({ storageState: sessionFor('gliederung') })

  test('Die eigene Ausschreibung ist ohne Anmeldelinks sichtbar', async ({ page }) => {
    await page.goto(await ausschreibungVon(testNamen.gliederung))
    await expect(page.getByRole('heading', { name: testNamen.veranstaltung, level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Belegung' })).toBeVisible()
    await expect(page.getByRole('link', { name: /Anmeldelinks/ })).toHaveCount(0)
  })

  test('Felder vom Landesverband sind gesperrt, eigene lassen sich bearbeiten', async ({ page }) => {
    const pfad = await ausschreibungVon(testNamen.gliederung)
    const { id, veranstaltungId } = await prisma.unterveranstaltung.findUniqueOrThrow({
      where: { id: pfad.split('/').at(-1) },
    })
    const angelegt = await Promise.all([
      prisma.customField.create({
        data: { name: 'Schwimmabzeichen', type: 'BASIC_SELECT', required: true, veranstaltungId },
      }),
      prisma.customField.create({ data: { name: 'Zustieg', type: 'BASIC_INPUT', positions: ['INTERN_ANMELDUNG'], unterveranstaltungId: id },
       }),
    ])

    await page.goto(`${pfad}/felder`)
    const gesperrt = page.getByRole('row', { name: /Schwimmabzeichen/ })
    await expect(gesperrt).toContainText('Auswahl aus einer Liste')
    await expect(gesperrt).toContainText('Landesverband')
    await expect(gesperrt.getByRole('button')).toHaveCount(0)

    await page.getByRole('button', { name: 'Feld', exact: true }).click()
    await page.getByRole('button', { name: 'Feld', exact: true }).click()
    await expect(page.getByRole('row').nth(1)).toContainText('Zustieg')

    await page.getByRole('button', { name: 'Zustieg bearbeiten' }).click()
    const blende = page.getByRole('dialog', { name: 'Feld bearbeiten' })
    await blende.getByLabel('Name').fill('Zustieg Bus')
    await blende.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByRole('row', { name: /Zustieg Bus/ })).toBeVisible()

    // Die Pflichtfrage würde sonst in den Anmeldungen anderer Tests auftauchen
    await prisma.customField.deleteMany({ where: { id: { in: angelegt.map((feld) => feld.id) } } })
  })

  test('Dokument hochladen, umbenennen, herunterladen und löschen', async ({ page }) => {
    await page.goto(`${await ausschreibungVon(testNamen.gliederung)}/dokumente`)
    await page
      .getByLabel('Dokument auswählen')
      .setInputFiles({ name: 'Packliste.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(61_000, 'x') })

    const zeile = page.getByRole('row', { name: /Packliste/ })
    await expect(zeile).toContainText('PDF, 61 KB')
    await expect(zeile).toContainText('Gero Gliedermann')

    const href = await zeile.getByRole('link', { name: 'Packliste herunterladen' }).getAttribute('href')
    expect((await (await page.request.get(href!)).body()).length).toBe(61_000)

    const aktionen = zeile.getByRole('button', { name: 'Aktionen für Packliste' })
    await aktionen.click()
    await page.getByRole('menuitem', { name: 'Umbenennen' }).click()
    await expect(page.getByRole('dialog').getByRole('textbox')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(aktionen).toBeFocused()

    await aktionen.click()
    await page.getByRole('menuitem', { name: 'Umbenennen' }).click()
    await page.getByRole('dialog').getByRole('textbox').fill('Badeerlaubnis')
    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByRole('row', { name: /Badeerlaubnis/ })).toBeVisible()

    // Dieselben Dokumente stehen in den Einstellungen, dort findet sie die Gliederung
    await page.getByRole('navigation', { name: 'Hauptmenü' }).getByRole('link', { name: 'Einstellungen' }).click()
    await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Aktionen für Badeerlaubnis' })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('row', { name: /Badeerlaubnis/ })).toBeVisible()

    await page.getByRole('button', { name: 'Aktionen für Badeerlaubnis' }).click()
    await page.getByRole('menuitem', { name: 'Löschen' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Löschen' }).click()
    await expect(page.getByText('Noch keine Dokumente hochgeladen.')).toBeVisible()
  })

  test('Eine fremde Ausschreibung bleibt verschlossen', async ({ page }) => {
    await page.goto(await ausschreibungVon(testNamen.fremdeGliederung))
    await expect(page.getByRole('heading', { name: 'Diese Seite gibt es hier nicht' })).toBeVisible()
    await expect(page.getByText(testNamen.fremdeGliederung)).toHaveCount(0)
  })
})
