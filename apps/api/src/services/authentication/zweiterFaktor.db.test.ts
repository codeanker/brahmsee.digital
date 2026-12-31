import { describe, expect, it } from 'vitest'

import { hashPassword } from '@codeanker/authentication'

import { createContext } from '../../context.js'
import prisma from '../../prisma.js'
import { callerFor, createAccount } from '../../test/fixtures.js'

import { schrittUm, totpCode } from './totp.js'
import { faktorRegeln } from './zweiterFaktor.js'

const password = 'Testpasswort-2026!'
const abgelehnt = { code: 'UNAUTHORIZED' }

async function neuerAccount() {
  const { id, email } = await createAccount('GLIEDERUNG_ADMIN')
  await prisma.account.update({ where: { id }, data: { password: await hashPassword(password) } })
  return { id, email }
}

const { authentication: oeffentlich } = await callerFor()
const login = (email: string, geraet?: string) => oeffentlich.login({ email, password, geraet })

async function ausweisVon(email: string, erwartet: 'einrichten' | 'abfragen') {
  const antwort = await login(email)
  expect(antwort.schritt).toBe(erwartet)
  return antwort.ausweis!
}

async function angemeldet(token: string) {
  const req = new Request('http://localhost/api/trpc', { headers: { authorization: `Bearer ${token}` } })
  return (await createContext({ req, resHeaders: new Headers(), info: {} as never })).authenticated
}

async function verbindeApp(ausweis: string) {
  const app = await oeffentlich.faktorAppVorbereiten({ ausweis })
  const antwort = await oeffentlich.faktorAppEinrichten({ ausweis: app.ausweis, code: totpCode(app.geheimnis) })
  return { ...antwort, geheimnis: app.geheimnis }
}

async function mitApp() {
  const account = await neuerAccount()
  return { ...account, ...(await verbindeApp(await ausweisVon(account.email, 'einrichten'))) }
}

/** Der Code aus dem Einrichten ist verbraucht, der nächste gilt schon */
const naechsterCode = (geheimnis: string) => totpCode(geheimnis, schrittUm() + 1)
const falscherCode = (geheimnis: string) => {
  const gueltig = [-1, 0, 1, 2].map((um) => totpCode(geheimnis, schrittUm() + um))
  return ['000000', '111111', '222222', '333333', '444444'].find((code) => !gueltig.includes(code))!
}
const pruefen = (ausweis: string, code: string, geraetMerken = false) =>
  oeffentlich.faktorPruefen({ ausweis, nachweis: { code }, geraetMerken })

const aktivitaeten = async (subjectId: string) =>
  (await prisma.activity.findMany({ where: { subjectId, subjectType: 'account' } })).map(({ description }) => description)

describe('Einrichten', () => {
  it('Nach dem Passwort gibt es nur einen Ausweis, der keine Daten öffnet', async () => {
    const { email } = await neuerAccount()
    const antwort = await login(email)
    expect(Object.keys(antwort).sort()).toEqual(['ausweis', 'schritt'])
    expect(await angemeldet(antwort.ausweis!)).toBe(false)
  })

  it('Erst ein richtiger Code verbindet die App, gespeichert wird nichts im Klartext', async () => {
    const { id, email } = await neuerAccount()
    const app = await oeffentlich.faktorAppVorbereiten({ ausweis: await ausweisVon(email, 'einrichten') })
    await expect(
      oeffentlich.faktorAppEinrichten({ ausweis: app.ausweis, code: falscherCode(app.geheimnis) })
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    expect(await prisma.zweiterFaktor.count({ where: { accountId: id } })).toBe(0)

    const { codes, accessToken } = await oeffentlich.faktorAppEinrichten({ ausweis: app.ausweis, code: totpCode(app.geheimnis) })
    expect(await angemeldet(accessToken)).toBe(true)
    expect(new Set(codes).size).toBe(8)
    expect(codes.every((code) => /^[2-9A-Z]{4}-[2-9A-Z]{4}$/.test(code))).toBe(true)

    const gespeichert = JSON.stringify([
      (await prisma.zweiterFaktor.findMany({ where: { accountId: id } })).map((faktor) => ({ ...faktor, zaehler: 0 })),
      await prisma.wiederherstellungscode.findMany({ where: { accountId: id } }),
    ])
    expect(gespeichert).not.toContain(app.geheimnis)
    for (const code of codes) expect(gespeichert).not.toContain(code.replace('-', ''))
    expect(await aktivitaeten(id)).toContain('Zweiter Faktor eingerichtet: App mit Code')
  })

  it('Ein Ausweis zum Einrichten gilt nicht mehr, sobald es einen Faktor gibt', async () => {
    const { email } = await neuerAccount()
    const [erster, zweiter] = [await ausweisVon(email, 'einrichten'), await ausweisVon(email, 'einrichten')]
    await verbindeApp(erster)
    await expect(oeffentlich.faktorAppVorbereiten({ ausweis: zweiter })).rejects.toMatchObject(abgelehnt)
    await expect(oeffentlich.faktorPasskeyVorbereiten({ ausweis: zweiter })).rejects.toMatchObject(abgelehnt)
  })

  it('Mit dem Ausweis zum Abfragen lässt sich kein neuer Faktor einrichten', async () => {
    const { email } = await mitApp()
    const ausweis = await ausweisVon(email, 'abfragen')
    await expect(oeffentlich.faktorAppVorbereiten({ ausweis })).rejects.toMatchObject(abgelehnt)
    await expect(oeffentlich.faktorPasskeyVorbereiten({ ausweis })).rejects.toMatchObject(abgelehnt)
  })
})

describe('Abfragen', () => {
  it('Ein Code gilt einmal', async () => {
    const { email, geheimnis } = await mitApp()
    const ausweis = await ausweisVon(email, 'abfragen')
    const code = naechsterCode(geheimnis)
    expect(await angemeldet((await pruefen(ausweis, code)).accessToken)).toBe(true)
    await expect(pruefen(ausweis, code)).rejects.toMatchObject(abgelehnt)
  })

  it('Gleichzeitig eingelöst kommt nur eine Anfrage durch', async () => {
    const { email, geheimnis } = await mitApp()
    const ausweis = await ausweisVon(email, 'abfragen')
    const code = naechsterCode(geheimnis)
    const antworten = await Promise.allSettled([pruefen(ausweis, code), pruefen(ausweis, code), pruefen(ausweis, code)])
    expect(antworten.filter(({ status }) => status === 'fulfilled')).toHaveLength(1)
  })

  it('Nach zu vielen Versuchen hilft auch der richtige Code nicht, bis die Sperre abläuft', async () => {
    const { id, email, geheimnis, codes } = await mitApp()
    const ausweis = await ausweisVon(email, 'abfragen')
    const falsch = falscherCode(geheimnis)
    // Auch ein neuer Login mit Passwort setzt die Versuche nicht zurück
    for (let versuch = 0; versuch < faktorRegeln.maxVersuche; versuch++) {
      await expect(pruefen(await ausweisVon(email, 'abfragen'), falsch)).rejects.toMatchObject(abgelehnt)
    }
    const gesperrt = { code: 'TOO_MANY_REQUESTS' }
    await expect(pruefen(ausweis, naechsterCode(geheimnis))).rejects.toMatchObject(gesperrt)
    await expect(oeffentlich.faktorWiederherstellen({ ausweis, code: codes[0]! })).rejects.toMatchObject(gesperrt)

    const vorbei = new Date(Date.now() - (faktorRegeln.sperreMinuten + 1) * 60_000)
    await prisma.account.update({ where: { id }, data: { faktorVersucheAb: vorbei } })
    await expect(pruefen(ausweis, naechsterCode(geheimnis))).resolves.toBeDefined()
  })

  it('Ein gemerktes Gerät fragt 30 Tage nicht, und nur für diesen Account', async () => {
    const { id, email, geheimnis } = await mitApp()
    const { geraet } = await pruefen(await ausweisVon(email, 'abfragen'), naechsterCode(geheimnis), true)
    expect(await login(email, geraet)).toMatchObject({ schritt: 'fertig' })

    const fremd = await mitApp()
    expect(await login(fremd.email, geraet)).toMatchObject({ schritt: 'abfragen' })

    const [gemerkt] = await prisma.gemerktesGeraet.findMany({ where: { accountId: id } })
    expect(gemerkt!.hash).not.toContain(geraet)
    expect(Math.round((gemerkt!.expiresAt.getTime() - Date.now()) / 86_400_000)).toBe(30)
    await prisma.gemerktesGeraet.update({ where: { id: gemerkt!.id }, data: { expiresAt: new Date() } })
    expect(await login(email, geraet)).toMatchObject({ schritt: 'abfragen' })
  })

  it('Ohne das Häkchen merkt sich der Server nichts', async () => {
    const { id, email, geheimnis } = await mitApp()
    const { geraet } = await pruefen(await ausweisVon(email, 'abfragen'), naechsterCode(geheimnis))
    expect(geraet).toBeUndefined()
    expect(await prisma.gemerktesGeraet.count({ where: { accountId: id } })).toBe(0)
  })
})

describe('Wiederherstellungscode', () => {
  it('Er führt zum Einrichten, gilt einmal und beendet die alten Sitzungen', async () => {
    const { id, email, accessToken, codes, geheimnis } = await mitApp()
    const abfragen = await ausweisVon(email, 'abfragen')
    const { ausweis, ...rest } = await oeffentlich.faktorWiederherstellen({ ausweis: abfragen, code: codes[0]!.toLowerCase() })
    expect(rest).toEqual({})
    expect(await angemeldet(ausweis)).toBe(false)
    await expect(oeffentlich.faktorWiederherstellen({ ausweis: abfragen, code: codes[0]! })).rejects.toMatchObject(abgelehnt)

    const neu = await verbindeApp(ausweis)
    expect(neu.codes).not.toContain(codes[1])
    expect(await angemeldet(accessToken)).toBe(false)
    expect(await angemeldet(neu.accessToken)).toBe(true)
    // Weder die alte App noch die alten Codes gelten weiter
    const ausweisNeu = await ausweisVon(email, 'abfragen')
    await expect(pruefen(ausweisNeu, naechsterCode(geheimnis))).rejects.toMatchObject(abgelehnt)
    await expect(oeffentlich.faktorWiederherstellen({ ausweis: ausweisNeu, code: codes[1]! })).rejects.toMatchObject(abgelehnt)
    expect(await aktivitaeten(id)).toContain('Wiederherstellungscode benutzt')
  })

  it('Der Code eines anderen Accounts gilt nicht', async () => {
    const [eigener, fremder] = [await mitApp(), await mitApp()]
    await expect(
      oeffentlich.faktorWiederherstellen({ ausweis: await ausweisVon(eigener.email, 'abfragen'), code: fremder.codes[0]! })
    ).rejects.toMatchObject(abgelehnt)
  })
})

describe('Zurücksetzen', () => {
  it('Beendet Sitzungen, gemerkte Geräte und offene Ausweise', async () => {
    const { id, email, accessToken, geheimnis } = await mitApp()
    const { geraet } = await pruefen(await ausweisVon(email, 'abfragen'), naechsterCode(geheimnis), true)
    const offen = await ausweisVon(email, 'abfragen')

    const admin = await createAccount('ADMIN')
    await (await callerFor(admin)).account.faktorZuruecksetzen({ id })

    expect(await angemeldet(accessToken)).toBe(false)
    await expect(pruefen(offen, naechsterCode(geheimnis))).rejects.toMatchObject(abgelehnt)
    expect(await login(email, geraet)).toMatchObject({ schritt: 'einrichten' })
    expect(await prisma.activity.findFirst({ where: { subjectId: id, type: 'DELETE' } })).toMatchObject({
      description: 'Zweiter Faktor zurückgesetzt',
      causerId: admin.id,
    })
  })

  it('Das dürfen nur System Admins, auch nicht für den eigenen Account', async () => {
    const { id } = await mitApp()
    const eigener = await callerFor(await prisma.account.findUniqueOrThrow({ where: { id } }))
    await expect(eigener.account.faktorZuruecksetzen({ id })).rejects.toThrow()
    await expect((await callerFor()).account.faktorZuruecksetzen({ id })).rejects.toThrow()
    expect(await prisma.zweiterFaktor.count({ where: { accountId: id } })).toBe(1)
  })
})

describe('Eigener Login', () => {
  it('Neue Codes und ein weiterer Weg brauchen das Passwort', async () => {
    const { id, email, codes, accessToken } = await mitApp()
    const { account } = await callerFor(await prisma.account.findUniqueOrThrow({ where: { id } }))
    const falsch = { code: 'BAD_REQUEST' }
    await expect(account.faktorCodesErneuern({ passwort: 'falsch' })).rejects.toMatchObject(falsch)
    await expect(account.faktorErgaenzen({ passwort: 'falsch' })).rejects.toMatchObject(falsch)

    const neue = await account.faktorCodesErneuern({ passwort: password })
    expect(neue).toHaveLength(8)
    await expect(
      oeffentlich.faktorWiederherstellen({ ausweis: await ausweisVon(email, 'abfragen'), code: codes[0]! })
    ).rejects.toMatchObject(abgelehnt)

    // Ein weiterer Weg lässt Codes und Sitzung bestehen
    const { ausweis } = await account.faktorErgaenzen({ passwort: password })
    expect((await verbindeApp(ausweis)).codes).toEqual([])
    expect(await angemeldet(accessToken)).toBe(true)
    expect(await account.faktorGet()).toMatchObject({ mitPasswort: true, codes: 8, faktoren: [{ art: 'APP' }] })
  })
})
