import { expect, test, type Page } from '@playwright/test'

import { prisma, testNamen } from '@codeanker/api/test'

import { eigeneAusschreibung } from './helpers/familie'
import { sessionFor } from './helpers/session'

/** Eigene Veranstaltung mit drei Kindern: zwei Geschwister mit einer Adresse und ein Kind ohne Adresse */
async function mitKindern(name: string) {
  const { id: unterveranstaltungId, gliederungId, veranstaltung } = await eigeneAusschreibung(name)
  const { veranstaltungId } = await prisma.unterveranstaltung.findUniqueOrThrow({ where: { id: unterveranstaltungId } })
  const familie = `${name}@e2e.example.org`
  for (const [firstname, email] of [
    ['Nele', familie],
    ['Ole', familie],
    ['Pia', ''],
  ] as const) {
    await prisma.anmeldung.create({
      data: {
        status: firstname === 'Ole' ? 'OFFEN' : 'BESTAETIGT',
        unterveranstaltung: { connect: { id: unterveranstaltungId } },
        person: {
          create: {
            firstname,
            lastname: 'Familie',
            email,
            telefon: '+49 4300 000003',
            birthday: new Date('2016-02-03'),
            gliederung: { connect: { id: gliederungId } },
          },
        },
      },
    })
  }
  return { unterveranstaltungId, veranstaltungId, gliederungId, veranstaltung, familie }
}

const editor = (page: Page) => page.getByRole('textbox', { name: 'Text', exact: true })
const vorschau = (page: Page) => page.frameLocator('iframe[title="Vorschau der E-Mail"]')

test.describe('Als System Admin', () => {
  test.use({ storageState: sessionFor('admin') })

  test('E-Mail schreiben, prüfen, senden und den Bericht ansehen', async ({ page }) => {
    const { veranstaltungId, familie } = await mitKindern('rundmail')
    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/e-mails/gesendet`)
    await page.getByRole('link', { name: 'E-Mail schreiben' }).click()

    await page.getByRole('textbox', { name: /^Betreff/ }).fill('Infos für {kinder}')
    await editor(page).click()
    await page.keyboard.type('Moin ')
    await page.getByRole('button', { name: 'Platzhalter' }).click()
    await page.getByRole('menuitem', { name: 'Vorname', exact: true }).click()
    await page.keyboard.type(', bald geht es los.')
    await expect(vorschau(page).getByText('bald geht es los.')).toBeVisible()
    await expect(page.getByText('2 Personen, 1 E-Mail-Adresse')).toBeVisible()
    await page.getByRole('button', { name: 'Weiter zum Prüfen' }).click()

    await expect(page.getByRole('heading', { name: 'Prüfen und senden', level: 1 })).toBeVisible()
    await expect(page.getByText('1 Person ohne E-Mail-Adresse')).toBeVisible()
    await expect(page.getByRole('cell', { name: familie })).toBeVisible()
    await page.getByRole('button', { name: 'Jetzt senden' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Senden' }).click()

    await page.getByRole('link', { name: 'Infos für {kinder}' }).click()
    await expect(page.getByText('Gesendet am')).toBeVisible()
    await expect(vorschau(page).getByText('bald geht es los.')).toBeVisible()
    const empfaenger = await prisma.rundmailEmpfaenger.findMany({ where: { rundmail: { veranstaltungId } } })
    expect(empfaenger.map(({ email }) => email)).toEqual([familie])
  })

  test('Versand planen, absagen und den Entwurf löschen', async ({ page }) => {
    const { veranstaltungId } = await mitKindern('geplant')
    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/e-mails/schreiben`)
    await page.getByRole('button', { name: /^Vorlage/ }).click()
    await page.getByRole('option', { name: 'Fotos fehlen noch' }).click()
    await expect(page.getByRole('textbox', { name: /^Betreff/ })).toHaveValue('Es fehlt noch ein Foto')
    await page.getByRole('button', { name: 'Weiter zum Prüfen' }).click()

    await page.getByText('Später senden').click()
    const morgen = new Date(Date.now() + 86_400_000)
    const datum = page.getByRole('textbox', { name: 'Datum' })
    await datum.fill(morgen.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }))
    await datum.press('Tab')
    await page.getByRole('button', { name: 'Versand planen' }).click()
    const zeile = page.getByRole('row', { name: /Es fehlt noch ein Foto/ })
    await expect(zeile).toContainText('Geplant')

    await zeile.getByRole('link').click()
    await page.getByRole('button', { name: 'Planung aufheben' }).click()
    await expect(page.getByText('Der Versand ist abgesagt')).toBeVisible()
    expect(await prisma.rundmail.count({ where: { veranstaltungId, stand: 'ENTWURF' } })).toBe(1)

    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/e-mails/gesendet`)
    await page.getByRole('button', { name: 'Aktionen für Es fehlt noch ein Foto' }).click()
    await page.getByRole('menuitem', { name: 'Löschen' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Löschen' }).click()
    await expect(page.getByText('E-Mail gelöscht')).toBeVisible()
    expect(await prisma.rundmail.count({ where: { veranstaltungId } })).toBe(0)
  })

  test('Falsche Adresse im Bericht ändern und noch einmal senden', async ({ page }) => {
    const { veranstaltungId, gliederungId, familie } = await mitKindern('unzustellbar')
    const nele = await prisma.anmeldung.findFirstOrThrow({
      where: { person: { firstname: 'Nele' }, unterveranstaltung: { veranstaltungId } },
    })
    const { inhalt, auswahl } = await prisma.rundmail.findFirstOrThrow({ where: { betreff: 'Infos vom Landesverband' } })
    const { id } = await prisma.rundmail.create({
      data: {
        veranstaltungId,
        betreff: 'Abfahrt',
        inhalt: inhalt!,
        auswahl: auswahl!,
        stand: 'GESENDET',
        gesendetAm: new Date(),
        empfaenger: {
          create: {
            email: familie,
            name: 'Nele Familie',
            werte: { vorname: 'zusammen', tickets: [], grund: '' },
            anmeldungIds: [nele.id],
            gliederungIds: [gliederungId],
            stand: 'FEHLGESCHLAGEN',
            grund: 'Adresse gibt es nicht',
          },
        },
      },
    })
    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/e-mails/${id}`)
    await page.getByRole('button', { name: 'Adresse von Nele Familie ändern' }).click()
    const blende = page.getByRole('dialog', { name: 'Adresse ändern' })
    await blende.getByLabel('E-Mail').fill('richtig@e2e.example.org')
    await blende.getByRole('button', { name: 'Speichern' }).click()
    await expect(blende).toHaveCount(0)
    await page.getByRole('button', { name: 'Noch einmal senden' }).click()
    await expect(page.getByRole('region', { name: 'Nicht zugestellt' })).toHaveCount(0)
    await expect.poll(async () => prisma.rundmailEmpfaenger.findMany({ where: { rundmailId: id } })).toMatchObject([
      { email: 'richtig@e2e.example.org', stand: 'GESENDET' },
    ])
  })

  test('Angaben im Text mit der Tastatur ausfüllen', async ({ page }) => {
    const { veranstaltungId } = await mitKindern('angaben')
    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/e-mails/schreiben`)
    await editor(page).click()
    await page.getByRole('button', { name: 'Kasten mit Angaben' }).click()
    await expect(editor(page)).toBeFocused()
    await page.keyboard.type('Treffpunkt')
    await page.keyboard.press('Tab')
    await page.keyboard.type('Bahnhof')
    await page.keyboard.press('Tab')
    await page.keyboard.type('Uhrzeit')
    await page.keyboard.press('Tab')
    await page.keyboard.type('15:15 Uhr')
    // Eine leere letzte Zeile verlässt den Kasten
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Bis dann')
    await expect(editor(page).locator('.angabe')).toHaveText([/Treffpunkt\s*Bahnhof/, /Uhrzeit\s*15:15 Uhr/])
    await expect(editor(page).locator('.angaben')).not.toContainText('Bis dann')
    await expect(vorschau(page).getByText('15:15 Uhr')).toBeVisible()
    await expect(vorschau(page).getByText('Bis dann')).toBeVisible()
  })

  test('Vorlage anlegen, automatische E-Mail abschalten und Aussehen ändern', async ({ page }) => {
    const { veranstaltungId } = await mitKindern('vorlagen')
    // Ohne Fotoabfrage ist der Schalter für „Foto fehlt“ gesperrt
    await prisma.veranstaltung.update({ where: { id: veranstaltungId }, data: { fotoAbfragen: true } })
    const basis = `/verwaltung/veranstaltung/${veranstaltungId}/e-mails`
    await page.goto(`${basis}/vorlagen`)
    await page.getByRole('link', { name: 'Neue Vorlage' }).click()
    await page.getByLabel('Name').fill('Testvorlage')
    await editor(page).click()
    await page.keyboard.type('Text der Vorlage')
    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByRole('heading', { name: 'Testvorlage' })).toBeVisible()

    await page.goto(`${basis}/automatisch`)
    await page.getByRole('switch', { name: 'E-Mail „Foto fehlt“ senden' }).click()
    await expect
      .poll(() => prisma.automatischeMail.findMany({ where: { veranstaltungId }, select: { anlass: true, aktiv: true } }))
      .toEqual([{ anlass: 'FOTO_FEHLT', aktiv: false }])

    await page.goto(`${basis}/aussehen`)
    await page.getByRole('textbox', { name: /^Name/ }).fill('Testjugend')
    await expect(vorschau(page).getByText('Testjugend')).toBeVisible()
    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByText('Änderungen noch nicht gespeichert')).toHaveCount(0)
    expect(await prisma.mailaussehen.findUniqueOrThrow({ where: { veranstaltungId } })).toMatchObject({ fussName: 'Testjugend' })
  })

  test('Nachricht an ausgewählte Anmeldungen und Ablehnen mit Begründung', async ({ page }) => {
    const { veranstaltungId } = await mitKindern('auswahl')
    const anmeldungen = `/verwaltung/veranstaltung/${veranstaltungId}/anmeldungen`
    await page.goto(anmeldungen)
    await page.getByRole('row', { name: /Nele Familie/ }).getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Nachricht senden' }).click()
    await expect(page.getByText('1 ausgewählte Person')).toBeVisible()
    await expect(page.getByText('1 Person, 1 E-Mail-Adresse')).toBeVisible()

    await page.goto(anmeldungen)
    await page.getByRole('row', { name: /Ole Familie/ }).getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Ablehnen' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Begründung').fill('Alle Plätze sind vergeben.')
    await dialog.getByRole('button', { name: 'Ablehnen' }).click()
    await expect
      .poll(() => prisma.anmeldung.count({ where: { status: 'ABGELEHNT', unterveranstaltung: { veranstaltungId } } }))
      .toBe(1)
  })
})

test.describe('Als Gliederungsadmin', () => {
  test.use({ storageState: sessionFor('gliederung') })

  test('schreibt nur an die eigenen Teilnehmenden', async ({ page }) => {
    const { unterveranstaltungId, gliederungId, veranstaltungId } = await mitKindern('gliederungsmail')
    await page.goto(`/unterveranstaltung/${unterveranstaltungId}/e-mails`)
    await page.getByRole('link', { name: 'E-Mail schreiben' }).click()
    await expect(page.getByText(`Du erreichst nur Personen, die über die ${testNamen.gliederung} angemeldet sind.`)).toBeVisible()
    await expect(page.getByLabel('Absender')).toHaveValue(testNamen.gliederung)
    await page.getByRole('textbox', { name: /^Betreff/ }).fill('Treffpunkt')
    await editor(page).click()
    await page.keyboard.type('Wir treffen uns am Bahnhof.')
    await page.getByRole('button', { name: 'Entwurf speichern' }).click()
    await expect(page.getByText('Entwurf gespeichert')).toBeVisible()
    expect(await prisma.rundmail.findMany({ where: { veranstaltungId } })).toMatchObject([{ betreff: 'Treffpunkt', gliederungId }])
  })
})
