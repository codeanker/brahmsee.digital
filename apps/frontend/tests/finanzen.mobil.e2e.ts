import { expect, test } from '@playwright/test'

import { prisma } from '@codeanker/api/test'

import { abgeschlosseneVeranstaltung, belegfoto } from './helpers/finanzen'
import { codeAnfordern, codeEingeben } from './helpers/session'

test('Bahnfahrt auf dem Smartphone abrechnen', async ({ page }) => {
  const { anmeldungId, email, account, hin, rueck } = await abgeschlosseneVeranstaltung('bahnfahrt')
  await prisma.bankverbindung.create({ data: { accountId: account.id, inhaber: 'Carlo Crewmann', iban: 'DE89370400440532013000' } })
  const { id } = await prisma.reisekostenfreigabe.create({
    data: { anmeldungId, hinfahrtAm: hin, rueckfahrtAm: rueck, gesendetAm: new Date() },
  })
  await codeEingeben(page, await codeAnfordern(page, email))
  await page.waitForURL(/\/start$/)
  await page.goto(`/reisekosten/${id}`)
  await expect(page.getByRole('navigation', { name: 'Hauptmenü' })).toBeHidden()

  await page.getByText('Bahn, Bus').click()
  const wahl = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Datei auswählen' }).click()
  await (await wahl).setFiles(belegfoto)
  await page.getByLabel('Betrag laut Beleg').pressSequentially('46,80')
  await page.getByLabel('Von').fill('Hamburg Hbf')
  await page.getByLabel('Nach').fill('Nortorf')
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Stimmt alles?' })).toBeVisible()
  await expect(page.getByText('Hamburg Hbf nach Nortorf')).toBeVisible()
  const einreichen = page.getByRole('button', { name: 'Einreichen' })
  await expect(einreichen).toBeDisabled()
  await page.getByLabel(/Die Fahrten haben so stattgefunden/).check()
  await einreichen.click()
  await expect(page.getByRole('region', { name: 'Deine Abrechnungen' })).toContainText('46,80 €')
})
