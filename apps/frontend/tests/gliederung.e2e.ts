import { expect, test } from '@playwright/test'

import { prisma, testNamen } from '@codeanker/api/test'

import { sessionFor } from './helpers/session'

test.use({ storageState: sessionFor('gliederung') })

test('Eigene Veranstaltung erstellen, einstellen und veröffentlichen', async ({ page }) => {
  const vorlage = await prisma.veranstaltung.findFirstOrThrow({ where: { name: testNamen.veranstaltung } })
  const { id: _, publicReadToken: __, ...rest } = vorlage
  const name = `Testfahrt ${Date.now()}`
  const { id } = await prisma.veranstaltung.create({ data: { ...rest, name } as never })

  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Eure Veranstaltungen' })).toBeVisible()
  await page.getByRole('link', { name: `Eigene Veranstaltung zu ${name} erstellen` }).click()
  await expect(page.getByRole('heading', { name: 'Eigene Veranstaltung erstellen', level: 1 })).toBeVisible()

  await page.getByRole('button', { name: 'Als Entwurf speichern' }).click()
  await expect(page).toHaveURL(/create/)
  await page.getByLabel('Plätze').click()
  await page.keyboard.type('24')
  await page.getByLabel('Titel *', { exact: true }).fill('Ab ans Wasser')
  await page.getByRole('button', { name: 'Als Entwurf speichern' }).click()

  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  await expect(page.getByText('Marketingseite veröffentlichen')).toBeVisible()
  const menue = page.getByRole('navigation', { name: 'Hauptmenü' })
  await menue.getByRole('link', { name: 'Einstellungen' }).click()
  await page.getByLabel('Anreise', { exact: true }).fill('Freitag um 15 Uhr')
  await page.getByLabel('Packliste').fill('Schlafsack\n\n  Isomatte ')
  await page.getByRole('switch', { name: 'Seite veröffentlicht' }).click()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByText('Änderungen gespeichert')).toBeVisible()
  await expect(page.getByText('Änderungen noch nicht gespeichert')).toBeHidden()

  const gespeichert = await prisma.unterveranstaltung.findFirstOrThrow({
    where: { veranstaltungId: id },
    include: { landingSettings: true },
  })
  expect(gespeichert).toMatchObject({
    maxTeilnehmende: 24,
    anreise: 'Freitag um 15 Uhr',
    packliste: ['Schlafsack', 'Isomatte'],
    veroeffentlicht: true,
    landingSettings: { heroTitle: 'Ab ans Wasser' },
  })

  await page.goto('/dashboard')
  await expect(page.getByRole('link', { name: `Eigene Veranstaltung zu ${name} erstellen` })).toBeHidden()
  await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible()
})

test('Bereiche der eigenen Veranstaltung', async ({ page }) => {
  await page.goto('/dashboard')
  await page.getByRole('link', { name: new RegExp(`${testNamen.veranstaltung}.*Öffnen`) }).click()
  await expect(page.getByRole('heading', { name: 'Zu erledigen' })).toBeVisible()
  const menue = page.getByRole('navigation', { name: 'Hauptmenü' })
  const seiten = {
    Anmeldungen: 'Anmeldungen',
    Marketingseite: 'Marketingseite',
    Programm: 'Programm',
    Anwesenheit: 'Anwesenheit',
    'Listen & Exporte': 'Listen & Exporte',
    Einstellungen: 'Einstellungen',
  }
  for (const [punkt, titel] of Object.entries(seiten)) {
    await menue.getByRole('link', { name: new RegExp(`^${punkt}`) }).click()
    await expect(page.getByRole('heading', { name: titel, level: 1 })).toBeVisible()
  }
  // Was nur der Landesverband darf, wird nicht angeboten
  await menue.getByRole('link', { name: 'Programm' }).click()
  await expect(page.getByRole('button', { name: 'Programmpunkt anlegen' })).toBeHidden()
  await menue.getByRole('link', { name: 'Listen & Exporte' }).click()
  await expect(page.getByText('Unterschriftenliste', { exact: true })).toBeVisible()
  await expect(page.getByText('Rechnungsimport')).toBeHidden()
  await menue.getByRole('link', { name: 'Personen' }).click()
  await expect(page.getByRole('heading', { name: 'Personen', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Person anlegen' })).toBeHidden()
})
