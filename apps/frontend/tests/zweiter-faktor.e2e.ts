import { expect, test, type Page } from '@playwright/test'

import {
  appCode,
  createTestAccount,
  prisma,
  testAccounts,
  testPassword,
  testWiederherstellungscodes,
  totpCode,
} from '@codeanker/api/test'

import { codeEingeben, loginMitFaktor, loginMitPasswort, sessionFor } from './helpers/session'

const neuerAccount = (name: string, zweiterFaktor: boolean) =>
  createTestAccount({
    email: `faktor.${name.toLowerCase()}@e2e.example.org`,
    firstname: name,
    lastname: 'Faktor',
    role: 'ADMIN',
    zweiterFaktor,
  })

const start = (page: Page) => page.getByRole('heading', { name: 'Veranstaltungen', level: 1 })

/** Verbindet die App mit dem Schlüssel von der Seite */
async function appEinrichten(page: Page) {
  await expect(page.getByRole('heading', { name: 'Zweiten Faktor einrichten' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'App mit Code' })).toBeChecked()
  await page.getByRole('button', { name: 'Weiter' }).click()

  await expect(page.getByRole('img', { name: 'QR-Code zum Einrichten der App' })).toBeVisible()
  const schluessel = (await page.locator('code').innerText()).replaceAll(' ', '')
  await page.getByLabel('Ziffer 1').click()
  await page.keyboard.type(totpCode(schluessel))
  await page.getByRole('button', { name: 'Prüfen und weiter' }).click()
  await expect(page.getByRole('heading', { name: 'Codes sichern' })).toBeVisible()
}

async function codesSichern(page: Page) {
  await expect(page.getByRole('heading', { name: 'Codes sichern' })).toBeVisible()
  const codes = await page.getByRole('list', { name: 'Wiederherstellungscodes' }).getByRole('listitem').allInnerTexts()
  expect(codes).toHaveLength(8)
  await expect(page.getByRole('button', { name: 'Fertig' })).toBeDisabled()
  await page.getByLabel('Ich habe die Codes an einem sicheren Ort abgelegt.').check()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(start(page)).toBeVisible()
  return codes
}

test('Einrichten: Ohne zweiten Faktor führt der Login nicht in die Anwendung', async ({ page }) => {
  const { email } = await neuerAccount('Erna', false)
  await loginMitPasswort(page, email)
  await expect(page.getByRole('heading', { name: 'Zweiten Faktor einrichten' })).toBeVisible()

  // Auch über die Adresszeile geht es nicht weiter
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login\/verwaltung\?redirect=/)

  await loginMitPasswort(page, email)
  await appEinrichten(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Herunterladen' }).click()
  expect((await download).suggestedFilename()).toBe('brahmsee-digital-codes.txt')
  const [code] = await codesSichern(page)
  expect(code).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/)
})

test('Einrichten mit Passkey, danach fragt der Login danach', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  const { email } = await neuerAccount('Paul', false)
  await loginMitPasswort(page, email)
  await page.getByRole('radio', { name: 'Passkey' }).check()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await codesSichern(page)

  await page.getByRole('button', { name: 'Abmelden' }).click()
  await loginMitPasswort(page, email)
  await expect(page.getByRole('heading', { name: 'Mit Passkey bestätigen' })).toBeVisible()
  await page.getByRole('button', { name: 'Passkey verwenden' }).click()
  await expect(start(page)).toBeVisible()
})

test('Abfragen: Ein falscher Code wird abgelehnt, ein gemerktes Gerät fragt nicht noch einmal', async ({ page }) => {
  const { id, email } = await neuerAccount('Fiete', true)
  await loginMitPasswort(page, email)
  const merken = page.getByLabel('Auf diesem Gerät 30 Tage lang nicht mehr fragen')
  await expect(merken).not.toBeChecked()
  await codeEingeben(page, '000000')
  await expect(page.getByRole('alert')).toContainText('Der Code stimmt nicht')
  await page.getByRole('button', { name: 'Zurück zum Login' }).click()

  await loginMitFaktor(page, email)
  await expect(start(page)).toBeVisible()
  expect(await prisma.gemerktesGeraet.count({ where: { accountId: id } })).toBe(0)
  await page.getByRole('button', { name: 'Abmelden' }).click()

  await loginMitPasswort(page, email)
  await merken.check()
  await codeEingeben(page, await appCode(email))
  await expect(start(page)).toBeVisible()
  await page.getByRole('button', { name: 'Abmelden' }).click()

  await loginMitPasswort(page, email)
  await expect(start(page)).toBeVisible()
})

test('Wiederherstellungscode: Danach wird der zweite Faktor neu eingerichtet', async ({ page }) => {
  const { id, email } = await neuerAccount('Wiebke', true)
  const [code] = await testWiederherstellungscodes(id)

  const einloesen = async () => {
    await loginMitPasswort(page, email)
    await page.getByRole('button', { name: 'Wiederherstellungscode eingeben' }).click()
    await page.getByPlaceholder('XXXX-XXXX').fill(code!)
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  }
  await einloesen()
  await appEinrichten(page)
  const neue = await codesSichern(page)
  expect(neue).not.toContain(code)

  await page.getByRole('button', { name: 'Abmelden' }).click()
  await einloesen()
  await expect(page.getByRole('alert')).toContainText('Der Code stimmt nicht oder wurde schon benutzt.')
})

test('Zurücksetzen beendet die Sitzung, die Person richtet neu ein', async ({ page, browser }) => {
  const { id, email } = await neuerAccount('Zora', true)
  await loginMitFaktor(page, email)
  await expect(start(page)).toBeVisible()

  const admin = await browser.newContext({ storageState: sessionFor('admin') })
  const seite = await admin.newPage()
  await seite.goto(`/verwaltung/accounts/${id}/detail`)
  await expect(seite.getByText('App mit Code, eingerichtet am')).toBeVisible()
  await seite.getByRole('button', { name: 'Zurücksetzen' }).click()
  await seite.getByRole('alertdialog').getByRole('button', { name: 'Zurücksetzen' }).click()
  await expect(seite.getByText('Zweiter Faktor zurückgesetzt')).toBeVisible()
  await expect(seite.getByText('Noch nicht eingerichtet.')).toBeVisible()
  await admin.close()

  await page.reload()
  await expect(page).toHaveURL(/\/login\/verwaltung/)
  await loginMitPasswort(page, email)
  await expect(page.getByRole('heading', { name: 'Zweiten Faktor einrichten' })).toBeVisible()

  const eintraege = await prisma.activity.findMany({ where: { subjectId: id }, include: { causer: true } })
  expect(eintraege.map(({ description, causer }) => [description, causer?.email])).toContainEqual([
    'Zweiter Faktor zurückgesetzt',
    testAccounts.admin.email,
  ])
})

test('Mein Login: Neue Codes gibt es nur mit dem Passwort', async ({ page }) => {
  const { email } = await neuerAccount('Nele', true)
  await loginMitFaktor(page, email)
  await page.getByRole('link', { name: 'Moin, Nele' }).click()
  await expect(page.getByText('Noch 0 von 8 Codes unbenutzt.')).toBeVisible()
  await page.getByRole('button', { name: 'Neue Codes erzeugen' }).click()

  const dialog = page.getByRole('dialog')
  await dialog.getByPlaceholder('Passwort').fill('falsch')
  await dialog.getByRole('button', { name: 'Weiter' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Das Passwort stimmt nicht.')
  await dialog.getByPlaceholder('Passwort').fill(testPassword)
  await dialog.getByRole('button', { name: 'Weiter' }).click()
  await dialog.getByLabel('Ich habe die Codes an einem sicheren Ort abgelegt.').check()
  await dialog.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.getByText('Noch 8 von 8 Codes unbenutzt.')).toBeVisible()
})
