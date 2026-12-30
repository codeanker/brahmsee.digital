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

    await bereiche(page).getByRole('link', { name: /^Anmeldungen/ }).click()
    await expect(page).toHaveURL(/\/anmeldungen$/)
    await expect(page.getByRole('row', { name: /Testkind/ }).first()).toBeVisible()

    await bereiche(page).getByRole('link', { name: 'Marketingseite' }).click()
    await expect(page.getByRole('heading', { name: 'Fragen & Antworten' })).toBeVisible()

    await bereiche(page).getByRole('link', { name: /^Dokumente/ }).click()
    await expect(page.getByRole('heading', { name: 'Dokument hochladen' })).toBeVisible()

    await bereiche(page).getByRole('link', { name: /^Felder/ }).click()
    await expect(page.getByRole('link', { name: 'Eigenes Feld hinzufügen' })).toBeVisible()

    await bereiche(page).getByRole('link', { name: /^Anmeldelinks/ }).click()
    await expect(page.getByRole('button', { name: 'Anmeldelink erstellen' })).toBeVisible()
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
    await expect(page.getByRole('heading', { name: testNamen.gliederung, level: 1 })).toBeVisible()
    await expect(bereiche(page).getByRole('link', { name: /^Anmeldelinks/ })).toHaveCount(0)
  })

  test('Dokument hochladen, umbenennen, herunterladen und löschen', async ({ page }) => {
    await page.goto(`${await ausschreibungVon(testNamen.gliederung)}/dokumente`)
    await page
      .getByLabel('Dokument auswählen')
      .setInputFiles({ name: 'Packliste.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(61_000, 'x') })

    const zeile = page.getByRole('row', { name: /Packliste/ })
    await expect(zeile).toContainText('PDF, 61 KB')
    await expect(zeile).toContainText('Gero Gliedermann')
    await expect(bereiche(page).getByRole('link', { name: /^Dokumente/ })).toContainText('1')

    const href = await zeile.getByRole('link', { name: 'Packliste herunterladen' }).getAttribute('href')
    expect((await (await page.request.get(href!)).body()).length).toBe(61_000)

    await zeile.getByRole('button', { name: 'Aktionen für Packliste' }).click()
    await page.getByRole('menuitem', { name: 'Umbenennen' }).click()
    await page.getByRole('dialog').getByRole('textbox').fill('Badeerlaubnis')
    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByRole('row', { name: /Badeerlaubnis/ })).toBeVisible()

    await page.getByRole('button', { name: 'Aktionen für Badeerlaubnis' }).click()
    await page.getByRole('menuitem', { name: 'Löschen' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click()
    await expect(page.getByText('Noch keine Dokumente hochgeladen.')).toBeVisible()
  })

  test('Eine fremde Ausschreibung bleibt verschlossen', async ({ page }) => {
    await page.goto(await ausschreibungVon(testNamen.fremdeGliederung))
    await expect(page.getByRole('alert')).toContainText('keinen Zugriff')
    await expect(page.getByText(testNamen.fremdeGliederung)).toHaveCount(0)
  })
})
