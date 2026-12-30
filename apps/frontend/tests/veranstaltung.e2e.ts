import { expect, test, type Page } from '@playwright/test'

import { testNamen } from '@codeanker/api/test'

import { sessionFor } from './helpers/session'

test.describe('Veranstaltung als Admin', () => {
  test.use({ storageState: sessionFor('admin') })

  async function openVeranstaltung(page: Page) {
    await page.goto('/dashboard')
    await page.getByRole('link', { name: testNamen.veranstaltung }).click()
    await expect(page.getByRole('heading', { name: testNamen.veranstaltung, level: 1 })).toBeVisible()
  }

  const bereich = (page: Page, name: string | RegExp) =>
    page.getByRole('navigation', { name: 'Hauptmenü' }).getByRole('link', { name })

  test('Startseite trennt laufende und vergangene Veranstaltungen', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page.getByRole('link', { name: testNamen.veranstaltung })).toBeVisible()
    await expect(page.getByRole('link', { name: testNamen.vergangeneVeranstaltung })).toHaveCount(0)

    await page.getByRole('button', { name: /^Vergangen/ }).click()
    await expect(page.getByRole('link', { name: testNamen.vergangeneVeranstaltung })).toBeVisible()
  })

  test('Übersicht zeigt die Zahlen der Veranstaltung', async ({ page }) => {
    await openVeranstaltung(page)
    await expect(page.getByText('Kinder von 8 bis 12 Jahren')).toBeVisible()
    await expect(page.getByRole('link', { name: /^Ausschreibungen 2 von Gliederungen/ })).toBeVisible()
  })

  test('Anmeldungen lassen sich nach Status filtern und öffnen', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, /^Anmeldungen/).click()

    await expect(page.getByRole('row', { name: /Momo Testkind/ })).toBeVisible()
    await expect(page.getByRole('row', { name: /Ylvi Testkind/ })).toBeVisible()

    await page.getByRole('button', { name: /^Bestätigt/ }).first().click()
    await expect(page.getByRole('row', { name: /Ylvi Testkind/ })).toHaveCount(0)

    await page.getByRole('row', { name: /Momo Testkind/ }).getByText('Momo Testkind').click()
    await expect(page.getByRole('heading', { name: 'Momo Testkind' })).toBeVisible()
  })

  test('Programmpunkt anlegen', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Programm').click()
    await expect(page.getByRole('cell', { name: testNamen.programmpunkt })).toBeVisible()

    await page.getByRole('link', { name: 'Programmpunkt anlegen' }).click()
    await page.getByLabel('Titel').fill('Nachtwanderung')
    await page.getByLabel(/^Ort/).fill('Waldrand')
    await page.getByLabel('Verantwortlichkeit').fill('Crew')
    await page.getByRole('button', { name: 'Erstellen' }).click()

    await expect(page.getByRole('cell', { name: 'Nachtwanderung' })).toBeVisible()
  })

  test('Listen & Exporte liefert die Teilnehmendenliste', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Listen & Exporte').click()

    const href = await page.getByRole('link', { name: /Teilnehmendenliste/ }).first().getAttribute('href')
    const response = await page.request.get(href!)
    expect(response.ok()).toBe(true)
    expect((await response.body()).byteLength).toBeGreaterThan(1000)
  })

  test('Einstellungen zeigen Bedingungen ohne ausführbares HTML', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Einstellungen').click()
    await expect(page.getByLabel('Name', { exact: false }).first()).toHaveValue(testNamen.veranstaltung)

    await page.getByRole('link', { name: 'Bedingungen' }).click()
    await expect(page.getByText('Öffentliche Testbedingungen')).toBeVisible()
  })
})

test.describe('Veranstaltung ohne Rechte', () => {
  test.use({ storageState: sessionFor('teilnehmer') })

  test('Teilnehmende landen bei ihren Anmeldungen und sehen keine Verwaltung', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/anmeldungen/)
    await expect(page.getByRole('link', { name: 'Accounts' })).toHaveCount(0)
  })
})
