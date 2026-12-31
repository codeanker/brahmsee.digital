import { expect, test, type Locator, type Page } from '@playwright/test'

import { createTestAccount, prisma, testAccounts, testNamen, testPassword } from '@codeanker/api/test'

import { iscPasswort, iscPersonen } from './helpers/isc'
import { codeAnfordern, codeEingeben, loginAs, loginMitFaktor, loginMitPasswort } from './helpers/session'

async function loginMitIsc(page: Page, person: keyof typeof iscPersonen) {
  await page.goto('/login/verwaltung')
  await page.getByRole('link', { name: 'DLRG ISC' }).click()
  await page.locator('#username').fill(iscPersonen[person].username)
  await page.locator('#password').fill(iscPasswort)
  await page.locator('#kc-login').click()
}

const falscherCode = 'Der Code stimmt nicht oder gilt nicht mehr.'

test.describe('Login der Verwaltung', () => {
  test('Mit E-Mail und Passwort anmelden und wieder abmelden', async ({ page }) => {
    await loginAs(page, 'admin')
    await expect(page.getByRole('heading', { name: 'Veranstaltungen', level: 1 })).toBeVisible()

    await page.getByRole('button', { name: 'Abmelden' }).click()
    await expect(page).toHaveURL(/\/login\/verwaltung$/)
  })

  test('Ein falsches Passwort wird abgelehnt', async ({ page }) => {
    await loginMitPasswort(page, testAccounts.admin.email, 'falsch')
    await expect(page.getByText('E-Mail oder Passwort stimmt nicht.')).toBeVisible()
    await expect(page).toHaveURL(/\/login\/verwaltung/)
  })

  test('Ohne Anmeldung führt jede Seite zum passenden Login', async ({ page }) => {
    await page.goto('/verwaltung/accounts/list')
    await expect(page).toHaveURL(/\/login\/verwaltung\?redirect=/)
    await page.goto('/tickets')
    await expect(page).toHaveURL(/\/login\?redirect=/)
  })

  test('Passwort kann zurückgesetzt werden', async ({ page }) => {
    const email = 'vergesslich@e2e.example.org'
    const neuesPasswort = `${testPassword}-neu`
    const { id: gliederungId } = await prisma.gliederung.findFirstOrThrow({ where: { name: testNamen.fremdeGliederung } })
    const account = await createTestAccount({
      email,
      firstname: 'Vera',
      lastname: 'Vergesslich',
      role: 'GLIEDERUNG_ADMIN',
      gliederungId,
    })

    await page.goto('/login/verwaltung')
    await page.getByRole('link', { name: 'Passwort vergessen?' }).click()
    await expect(page.getByRole('heading', { name: 'Passwort vergessen' })).toBeVisible()
    await page.getByLabel('E-Mail-Adresse').fill(email)
    await page.getByRole('button', { name: 'Link anfordern' }).click()
    await expect(page.getByText('Gibt es ein Konto zu dieser Adresse')).toBeVisible()

    // Die E-Mail wird im Test nicht verschickt, der Link steht in der Datenbank
    const token = async () => (await prisma.account.findUniqueOrThrow({ where: { id: account.id } })).passwordResetToken
    await expect.poll(token).not.toBeNull()
    await page.goto(`/password-reset/${await token()}`)
    await page.getByPlaceholder('Neues Passwort').fill(neuesPasswort)
    await page.getByRole('button', { name: 'Passwort speichern' }).click()
    await expect(page.getByText('Dein Passwort ist gespeichert.')).toBeVisible()

    await loginMitFaktor(page, email, neuesPasswort)
    await expect(page.getByRole('heading', { name: 'Veranstaltungen', level: 1 })).toBeVisible()
  })

  test('Wer sich zum ersten Mal über das ISC anmeldet, fragt nur den Zugriff an', async ({ page }) => {
    await loginMitIsc(page, 'neu')
    await expect(page.getByRole('heading', { name: 'Zugriff auf eine Gliederung' })).toBeVisible()
    expect(page.url()).not.toContain('jwt')

    // Auch über die Adresszeile geht es nicht weiter
    await page.goto('/tickets')
    await expect(page).toHaveURL(/\/anfrage\/gliederung$/)

    await page.getByPlaceholder('Gliederung suchen').fill(testNamen.gliederung)
    await page.getByText(testNamen.gliederung, { exact: true }).click()
    await page.getByRole('button', { name: 'Zugriff anfragen' }).click()
    await expect(page.getByText('noch nicht bestätigt')).toBeVisible()

    const anfrage = await prisma.gliederungToAccount.findFirstOrThrow({
      where: { account: { email: iscPersonen.neu.email } },
    })
    await page.goto(`/confirm/gliederung-access/${anfrage.confirmByGliederungToken}`)
    await page.getByRole('button', { name: 'Zugriff bestätigen' }).click()
    await expect(page.getByRole('heading', { name: 'Zugriff bestätigt' })).toBeVisible()
    await page.goto('/dashboard')
    await expect(page.getByRole('heading', { name: 'Veranstaltungen', level: 1 })).toBeVisible()
  })
})

test.describe('Login für Teilnehmende', () => {
  test('Mit einem Code anmelden, er gilt nur einmal', async ({ page, browser }) => {
    const email = 'einmal@e2e.example.org'
    await createTestAccount({ email, firstname: 'Enno', lastname: 'Einmal', role: 'USER' })

    const code = await codeAnfordern(page, email)
    await codeEingeben(page, '000000')
    await expect(page.getByRole('alert')).toContainText(falscherCode)
    await codeEingeben(page, code)
    await page.waitForURL((url) => !url.pathname.startsWith('/login'))

    const zweites = await browser.newPage()
    const antwort = await zweites.request.post('/api/trpc/authentication.codeEinloesen', {
      data: { json: { email, code, angemeldetBleiben: true } },
    })
    expect(antwort.status()).toBe(401)
    await zweites.close()
  })
})

test.describe('Verbotene Wege', () => {
  test('Ein Code öffnet kein Konto der Verwaltung, und die Seite verrät es nicht', async ({ page }) => {
    for (const email of [testAccounts.admin.email, 'gibt.es.nicht@e2e.example.org']) {
      await page.goto('/login')
      await page.getByLabel('E-Mail-Adresse').fill(email)
      await page.getByRole('button', { name: 'Code senden' }).click()
      await expect(page.getByRole('heading', { name: 'Code eingeben' })).toBeVisible()
      await codeEingeben(page, '123456')
      await expect(page.getByRole('alert')).toContainText(falscherCode)
    }
    expect(await prisma.loginCode.count({ where: { account: { email: testAccounts.admin.email } } })).toBe(0)
  })

  test('Mit Passwort kommt niemand in ein Konto von Teilnehmenden', async ({ page }) => {
    await loginMitPasswort(page, testAccounts.teilnehmer.email)
    await expect(page.getByText('E-Mail oder Passwort stimmt nicht.')).toBeVisible()
  })

  test('Das ISC öffnet kein Konto von Teilnehmenden', async ({ page }) => {
    await loginMitIsc(page, 'teilnehmend')
    await expect(page.getByRole('alert')).toContainText('Konto für Teilnehmende')
    await expect(page).toHaveURL(/\/login\/verwaltung/)
  })
})

test.describe('Maße des Logins', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  for (const [breite, formular, hoehe] of [
    [1440, 377, 34],
    [390, 390 - 2 * 21, 55],
  ] as const) {
    test(`Login für die Verwaltung bei ${breite} px`, async ({ page }) => {
      await page.setViewportSize({ width: breite, height: 900 })
      await page.goto('/login/verwaltung')
      const mass = async (ziel: Locator) => (await ziel.boundingBox())!

      const logo = await mass(page.locator('main img'))
      const link = page.getByRole('link', { name: 'Zum Login mit Code' }).locator('..')
      const unten = await mass(link)
      expect((await mass(page.locator('main'))).width).toBe(formular)
      for (const ziel of [
        page.getByLabel('E-Mail-Adresse'),
        page.getByPlaceholder('Passwort'),
        page.getByRole('button', { name: 'Anmelden', exact: true }),
        page.getByRole('link', { name: 'DLRG ISC' }),
      ])
        expect((await mass(ziel)).height).toBe(hoehe)
      if (breite === 1440) expect(unten.y + unten.height - logo.y).toBeCloseTo(610, 0)
    })
  }
})
