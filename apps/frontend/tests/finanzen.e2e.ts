import { expect, test } from '@playwright/test'

import { prisma } from '@codeanker/api/test'

import { abgeschlosseneVeranstaltung, belegfoto } from './helpers/finanzen'
import { codeAnfordern, codeEingeben, sessionFor } from './helpers/session'

test('Reisekosten: ausfüllen, einreichen und freigeben', async ({ page, browser }) => {
  const { veranstaltungId, anmeldungId, email, hin, rueck } = await abgeschlosseneVeranstaltung('reisekosten')
  const { id: freigabeId } = await prisma.reisekostenfreigabe.create({
    data: { anmeldungId, material: true, transportiert: 'Zelte', hinfahrtAm: hin, rueckfahrtAm: rueck, gesendetAm: new Date() },
  })
  await codeEingeben(page, await codeAnfordern(page, email))
  await page.waitForURL(/\/start$/)
  await page.getByRole('link', { name: 'Reisekosten abrechnen' }).click()
  await expect(page.getByRole('heading', { name: 'Reisekosten für Carlo Crewmann' })).toBeVisible()
  await expect(page.getByText('Du bekommst 0,30 € je km')).toBeVisible()

  // Ohne Kartendienst bleibt die getippte Adresse stehen, die Kilometer kommen von Hand
  await page.getByRole('button', { name: /^Von/ }).click()
  await page.getByLabel('Adresse', { exact: true }).fill('Musterweg 1, 24000 Musterstadt')
  await page.getByRole('button', { name: /übernehmen/ }).click()
  await page.getByLabel('Kilometer, eine Richtung').pressSequentially('100')
  await page.getByLabel('Kilometer, eine Richtung').press('Tab')
  await expect(page.getByRole('region', { name: 'Du bekommst zurück' })).toContainText('60,00 €')

  await page.getByRole('button', { name: 'Konto eintragen' }).click()
  const konto = page.getByRole('dialog', { name: 'Konto für Erstattungen' })
  await expect(konto.getByLabel('Kontoinhaber*in')).toHaveValue('Carlo Crewmann')
  await konto.getByLabel('IBAN').fill('DE89 3704 0044 0532 0130 00')
  await konto.getByRole('button', { name: 'Speichern' }).click()
  await expect(konto).toHaveCount(0)

  await page.getByRole('button', { name: 'Entwurf speichern' }).click()
  await expect(page.getByText('Entwurf gespeichert')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /Musterweg 1, 24000 Musterstadt/ })).toBeVisible()
  await page.getByRole('button', { name: 'Einreichen' }).click()
  await expect(page.getByRole('region', { name: 'Deine Abrechnungen' })).toContainText('Zu prüfen')

  const admin = await (await browser.newContext({ storageState: sessionFor('admin') })).newPage()
  await admin.goto(`/verwaltung/veranstaltung/${veranstaltungId}/finanzen/reisekosten`)
  await admin.getByRole('button', { name: 'Prüfen', exact: true }).click()
  await expect(admin.getByRole('heading', { name: /Carlo Crewmann/ })).toBeVisible()
  await admin.getByRole('button', { name: /reigeben$/ }).click()
  await expect
    .poll(async () => (await prisma.reisekostenabrechnung.findFirstOrThrow({ where: { freigabeId } })).stand)
    .toBe('FREIGEGEBEN')
  await admin.context().close()

  await page.reload()
  await expect(page.getByRole('region', { name: 'Deine Abrechnungen' })).toContainText('Freigegeben')
})

test('Beleg sammeln, als Auslage einreichen und buchen', async ({ page, browser }) => {
  const { veranstaltungId, email, account } = await abgeschlosseneVeranstaltung('auslage')
  await prisma.bankverbindung.create({ data: { accountId: account.id, inhaber: 'Carlo Crewmann', iban: 'DE89370400440532013000' } })
  await codeEingeben(page, await codeAnfordern(page, email))
  await page.waitForURL(/\/start$/)
  await page.getByRole('link', { name: 'Meine Belege' }).click()

  const wahl = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Foto oder PDF hochladen' }).click()
  await (await wahl).setFiles(belegfoto)
  await page.getByLabel('Notiz (freiwillig)').fill('Bastelkram')
  await page.getByRole('button', { name: 'Speichern, später zuordnen' }).click()

  await page.getByRole('link', { name: /Bastelkram.*Gesammelt/ }).click()
  await page.getByLabel('Betrag').pressSequentially('12,50')
  const datum = page.getByRole('textbox', { name: 'Datum' })
  await datum.fill(new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }))
  await datum.press('Tab')
  await page.getByRole('button', { name: 'Einreichen' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Bastelkram' })).toContainText('Zu prüfen')

  const admin = await (await browser.newContext({ storageState: sessionFor('admin') })).newPage()
  await admin.goto(`/verwaltung/veranstaltung/${veranstaltungId}/finanzen/belege`)
  await admin.getByRole('cell', { name: 'Bastelkram' }).click()
  const blende = admin.getByRole('dialog', { name: 'Beleg prüfen' })
  await expect(blende.getByText('hat 12,50 € ausgelegt')).toBeVisible()
  // Ohne Kalkulation gibt es keinen Posten, der Hinweis führt dorthin
  await blende.getByRole('link', { name: 'Kalkulation' }).click()
  await admin.getByRole('button', { name: 'Kalkulation anlegen' }).click()
  await expect(admin.getByRole('button', { name: 'Kalkulation anlegen' })).toHaveCount(0)
  await admin.goto(`/verwaltung/veranstaltung/${veranstaltungId}/finanzen/belege`)
  await admin.getByRole('cell', { name: 'Bastelkram' }).click()
  await blende.getByRole('button', { name: /Posten/ }).click()
  await admin.getByRole('option', { name: 'Fahrtkosten Helfende' }).click()
  await blende.getByRole('button', { name: 'Buchen und erstatten' }).click()
  await expect(blende).toHaveCount(0)
  await admin.context().close()

  await page.reload()
  await expect(page.getByRole('listitem').filter({ hasText: 'Bastelkram' })).not.toContainText('Zu prüfen')
  expect(await prisma.finanzbuchung.findFirst({ where: { veranstaltungId } })).toMatchObject({ stand: 'GEBUCHT', betrag: 12_50 })
})

test.describe('Verwaltung', () => {
  test.use({ storageState: sessionFor('admin') })

  test('Der Tagesabschluss im Kiosk steht danach in der Kasse', async ({ page }) => {
    const { veranstaltungId } = await abgeschlosseneVeranstaltung('kiosk')
    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/finanzen/kiosk`)
    await page.getByRole('button', { name: 'Tag abschließen' }).click()
    const blende = page.getByRole('dialog', { name: 'Tag abschließen' })
    await blende.getByLabel('Anzahl 20 €').fill('3')
    await blende.getByLabel('Anzahl 50 Cent').fill('5')
    await blende.getByLabel('Gezählt mit').fill('Gabi Musterfrau')
    await blende.getByRole('button', { name: 'Abschließen' }).click()
    await expect(blende).toHaveCount(0)
    await page.getByRole('link', { name: 'Kasse' }).click()
    await expect(page.getByRole('table')).toContainText('62,50 €')
  })

  test('Ein Lauf enthält Beitrag und Storno und bleibt nach dem Festschreiben, wie er ist', async ({ page }) => {
    const { veranstaltungId, ausschreibungId, gliederungId } = await abgeschlosseneVeranstaltung('lauf')
    const person = (firstname: string) => ({
      create: {
        firstname,
        lastname: 'Laufkind',
        email: 'laufkind@e2e.example.org',
        telefon: '+49 4300 000004',
        birthday: new Date('2016-02-03'),
        gliederung: { connect: { id: gliederungId } },
      },
    })
    for (const firstname of ['Lena', 'Lars']) {
      await prisma.anmeldung.create({
        data: { status: 'BESTAETIGT', unterveranstaltung: { connect: { id: ausschreibungId } }, person: person(firstname) },
      })
    }
    const { id: abgemeldet } = await prisma.anmeldung.findFirstOrThrow({
      where: { unterveranstaltungId: ausschreibungId, person: { firstname: 'Lars' } },
    })
    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/anmeldungen/${abgemeldet}`)
    await page.getByRole('button', { name: 'Abmelden und stornieren' }).click()
    const blende = page.getByRole('dialog', { name: 'Lars Laufkind abmelden' })
    await blende.getByRole('button', { name: /Grund/ }).click()
    await page.getByRole('option', { name: 'Krankheit' }).click()
    await blende.getByRole('radio', { name: /Eigener Betrag/ }).check()
    await blende.getByRole('spinbutton', { name: 'Betrag' }).pressSequentially('20')
    await blende.getByLabel('Begründung').fill('Kurzfristig erkrankt')
    await blende.getByRole('button', { name: 'Abmelden' }).click()
    await expect(blende).toHaveCount(0)

    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/finanzen/abrechnung`)
    await page.getByRole('button', { name: 'Abrechnungslauf anlegen' }).click()
    await expect(page.getByRole('heading', { name: '1. Abrechnungslauf', level: 1 })).toBeVisible()
    await expect(page.getByText('Lars Laufkind')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Zusammenfassung' })).toContainText('70,00 €')

    await page.getByRole('button', { name: 'Festschreiben' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('checkbox').check()
    await dialog.getByRole('button', { name: /estschreiben$/ }).click()
    const download = page.waitForEvent('download')
    await page.getByRole('link', { name: 'Export herunterladen' }).click()
    expect((await download).suggestedFilename()).toMatch(/\.csv$/)
    await expect(page.getByRole('cell', { name: '50,00' }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Lauf verwerfen' })).toHaveCount(0)
    expect(await prisma.abrechnungslauf.findFirst({ where: { veranstaltungId } })).toMatchObject({ stand: 'FESTGESCHRIEBEN' })
  })
})
