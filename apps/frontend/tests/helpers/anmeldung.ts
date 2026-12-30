import { expect, type Page } from '@playwright/test'

/** Schritt 1 für ein neues Kind, die Adresse von Hand */
export async function kindAusfuellen(page: Page, { vorname, email }: { vorname: string; email: string }) {
  await page.getByLabel('Vorname').fill(vorname)
  await page.getByLabel('Nachname').fill('Neumann')
  await page.getByLabel('Geburtsdatum').fill('03.02.2016')
  await page.getByLabel('Geburtsdatum').press('Enter')
  await page.getByLabel('Geburtsdatum').press('Escape')
  await page.getByRole('button', { name: /Geschlecht/ }).click()
  await page.getByRole('option', { name: 'Weiblich' }).click()
  await page.getByRole('button', { name: 'Trage sie von Hand ein.' }).click()
  await page.getByLabel('Straße').last().fill('Seestraße')
  await page.getByLabel('Hausnummer').fill('12')
  await page.getByLabel('Postleitzahl').last().fill('24340')
  await page.getByLabel(/^Ort/).fill('Eckernförde')
  await page.getByLabel('Deine E-Mail-Adresse').fill(email)
  await page.getByLabel('Deine Telefonnummer').fill('0151 00000000')
  await page.getByRole('button', { name: 'Weiter zur Verpflegung' }).click()
  await expect(page.getByRole('heading', { name: `Was isst ${vorname}?` })).toBeVisible()
}

export async function notfallkontaktAusfuellen(page: Page) {
  await page.getByLabel('Vorname').fill('Nora')
  await page.getByLabel('Nachname').fill('Neumann')
  await page.getByLabel('Telefon').fill('0151 00000001')
}

export async function verbindlichAnmelden(page: Page) {
  await page.getByRole('checkbox', { name: /Teilnahmebedingungen/ }).check()
  await page.getByRole('checkbox', { name: /Datenschutz/ }).check()
  await page.getByRole('button', { name: 'Verbindlich anmelden' }).click()
}
