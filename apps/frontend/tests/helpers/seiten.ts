import { expect, type Browser, type Page } from '@playwright/test'

import { prisma, testAccounts, testNamen, type TestAccount } from '@codeanker/api/test'

import { sessionFor } from './session'

export type Rolle = TestAccount | 'ohne Login'

type Datensatz = { path: string; name?: string; children?: Datensatz[] }

/** Der Router der laufenden App, mit allen Adressen, wie sie im Code stehen */
function routen(page: Page) {
  return page.evaluate(() => {
    const element = document.querySelector('#app') as unknown as {
      __vue_app__: {
        config: {
          globalProperties: {
            $router: {
              options: { routes: Datensatz[] }
              getRoutes: () => { path: string; redirect?: unknown; meta: { public?: boolean }; children: unknown[] }[]
            }
          }
        }
      }
    }
    const { options, getRoutes } = element.__vue_app__.config.globalProperties.$router
    const namen = (liste: Datensatz[]): string[] =>
      liste.flatMap(({ name, children }) => [...(name ? [name] : []), ...namen(children ?? [])])
    return {
      namen: namen(options.routes),
      adressen: getRoutes().map(({ path, meta }) => ({ path, public: !!meta.public })),
    }
  })
}

export async function alleRouten(page: Page) {
  await page.goto('/login')
  await expect(page.getByRole('heading').first()).toBeVisible()
  return routen(page)
}

async function parameter(rolle: Rolle): Promise<Record<string, string>> {
  const gliederung = await prisma.gliederung.findFirstOrThrow({ where: { name: testNamen.gliederung } })
  const veranstaltung = await prisma.veranstaltung.findFirstOrThrow({ where: { name: testNamen.veranstaltung } })
  const [ausschreibung, anmeldung, ort, account, standardrolle, mahlzeit, zelt, beleg, lauf, reisekosten, rundmail, vorlage] = await Promise.all([
    prisma.unterveranstaltung.findFirstOrThrow({
      where: { gliederungId: gliederung.id, veranstaltungId: veranstaltung.id },
    }),
    prisma.anmeldung.findFirstOrThrow({ where: { person: { firstname: 'Momo' } } }),
    prisma.ort.findFirstOrThrow({ where: { name: testNamen.ort } }),
    prisma.account.findFirstOrThrow({
      where: { email: testAccounts[rolle === 'ohne Login' ? 'teilnehmer' : rolle].email },
    }),
    prisma.rolle.findFirstOrThrow({ where: { name: 'Finanzen' } }),
    prisma.mahlzeit.findFirstOrThrow({ where: { veranstaltungId: veranstaltung.id } }),
    prisma.zeltbestand.findFirstOrThrow({ where: { zelttyp: { name: testNamen.zelttyp } } }),
    prisma.beleg.findFirstOrThrow({ where: { notiz: 'Bastelmaterial' } }),
    prisma.abrechnungslauf.findFirstOrThrow({ where: { veranstaltung: { name: testNamen.vergangeneVeranstaltung } } }),
    prisma.reisekostenabrechnung.findFirstOrThrow({
      where: { freigabe: { anmeldung: { person: { account: { email: testAccounts.crew.email } } } } },
    }),
    prisma.rundmail.findFirstOrThrow({
      where: { stand: 'ENTWURF', veranstaltungId: veranstaltung.id, gliederungId: rolle === 'gliederung' ? gliederung.id : null },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.mailvorlage.findFirstOrThrow({ orderBy: { position: 'asc' } }),
  ])
  return {
    veranstaltungId: veranstaltung.id,
    unterveranstaltungId: ausschreibung.id,
    anmeldungId: anmeldung.id,
    gliederungId: gliederung.id,
    ortId: ort.id,
    accountId: account.id,
    rolleId: standardrolle.id,
    mahlzeitId: mahlzeit.id,
    zeltId: zelt.id,
    belegId: beleg.id,
    laufId: lauf.id,
    reisekostenId: reisekosten.id,
    freigabeId: reisekosten.freigabeId,
    personId: rolle === 'teilnehmer' || rolle === 'crew' ? account.personId : anmeldung.personId,
    rundmailId: rundmail.id,
    vorlageId: vorlage.id,
    anlass: 'anmeldung_bestaetigt',
    publicReadToken: veranstaltung.publicReadToken ?? '',
    abschnitt: 'kopfbereich',
    // Abgelaufene Links zeigen einen Hinweis, das ist hier der geprüfte Fall
    activationToken: '00000000-0000-4000-8000-000000000000',
    token: '00000000-0000-4000-8000-000000000000',
    pfad: 'gibt/es/nicht',
  }
}

export async function adressenFuer(page: Page, rolle: Rolle) {
  const [{ adressen }, werte] = await Promise.all([alleRouten(page), parameter(rolle)])
  return [
    ...new Set(
      adressen
        .filter((adresse) => rolle !== 'ohne Login' || adresse.public)
        .map(({ path }) =>
          path.replace(/:(\w+)(\([^)]*\))?\??/g, (_, name: string) => {
            const wert = werte[name]
            if (!wert) throw new Error(`Für „${name}“ in ${path} fehlt ein Wert in tests/helpers/seiten.ts`)
            return wert
          })
        )
    ),
  ]
}

/** Was über den rechten Rand hinausragt, ohne dass sich der Bereich seitlich schieben lässt */
export function ueberstand(page: Page) {
  return page.evaluate(() => {
    const breite = document.documentElement.clientWidth
    const bedienbar = 'a, button, input, select, textarea, h1, h2, h3, [contenteditable]'
    return Array.from(document.querySelectorAll('body *'))
      .filter((element) => {
        const { right, width, height } = element.getBoundingClientRect()
        if (right <= breite + 1 || width <= 1 || height <= 1 || !element.checkVisibility()) return false
        for (let eltern = element.parentElement; eltern; eltern = eltern.parentElement) {
          const { overflowX } = getComputedStyle(eltern)
          if (overflowX === 'auto' || overflowX === 'scroll') return false
          // Abgeschnittene Bilder sind gewollt, abgeschnittene Knöpfe und Überschriften nicht
          if ((overflowX === 'hidden' || overflowX === 'clip') && !element.matches(bedienbar)) return false
        }
        return true
      })
      .slice(0, 3)
      .map((element) => `${element.outerHTML.slice(0, 120)} endet bei ${element.getBoundingClientRect().right} px`)
  })
}

/** Öffnet jede Adresse einmal und sammelt, was nicht stimmt */
export async function pruefeAdressen(
  browser: Browser,
  rolle: Rolle,
  adressen: string[],
  zusatz: (page: Page) => Promise<string[]> = async () => [],
  viewport?: { width: number; height: number }
) {
  const context = await browser.newContext({
    ...(rolle === 'ohne Login' ? {} : { storageState: sessionFor(rolle) }),
    ...(viewport ? { viewport } : {}),
  })
  const offen = [...adressen]
  const fehler: string[] = []

  async function abarbeiten() {
    for (let adresse = offen.shift(); adresse; adresse = offen.shift()) {
      const page = await context.newPage()
      const melden = (text: string) => fehler.push(`${adresse}: ${text}`)
      page.on('pageerror', (error) => melden(`Fehler im Skript: ${error.message}`))
      page.on('console', (message) => {
        // Abgelehnte Anfragen prüft der Status der Antwort, hier zählen die Meldungen der App
        // Die Aufzeichnung von Playwright setzt ein Skript in jeden Rahmen. Die Vorschau der E-Mails lässt keine Skripte zu.
        if (message.location().url === 'about:srcdoc' && message.text().startsWith('Blocked script execution')) return
        if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
          melden(`Konsole: ${message.text().slice(0, 300)}`)
        }
      })
      page.on('response', (response) => {
        if (response.status() >= 500) melden(`${response.status()} von ${response.url().slice(0, 200)}`)
      })
      await page.goto(adresse)
      await page.waitForLoadState('networkidle')
      // Unter Last kann die Weiterleitung noch laufen. Bleibt die Seite leer, melden das die Zeilen darunter.
      await page.getByRole('heading').first().waitFor({ state: 'attached', timeout: 10_000 }).catch(() => undefined)
      const text = await page.locator('#app').innerText()
      const ueberschriften = await page.getByRole('heading').count()
      if (text.trim().length < 20 || ueberschriften === 0) melden(`leere Seite (${page.url()})`)
      for (const meldung of await zusatz(page)) melden(meldung)
      await page.close()
    }
  }
  await Promise.all(Array.from({ length: 5 }, abarbeiten))
  await context.close()
  return fehler
}
