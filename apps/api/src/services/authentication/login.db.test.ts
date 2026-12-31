import { randomUUID } from 'node:crypto'

import type { AccountStatus, Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { hashPassword } from '@codeanker/authentication'

import { signAccount } from '../../authentication.js'
import { createContext } from '../../context.js'
import prisma from '../../prisma.js'
import { ROLLE_GLIEDERUNG_ADMIN } from '../../rechte.js'
import { findOrCreateAccount } from '../../routes/oidc/index.js'
import { callerFor, createAccount, createAnmeldung, createGliederung, createWorld } from '../../test/fixtures.js'
import { sendMail } from '../../util/mail.js'

import { loginCodeRegeln, sendLoginCode } from './loginCode.js'

const passwort = 'Testpasswort-2026!'
const falsch = { code: 'UNAUTHORIZED' }

const mails = (email: string) =>
  vi
    .mocked(sendMail)
    .mock.calls.map(([mail]) => mail)
    .filter(({ to }) => to === email)

/** Fordert einen Code an und liest ihn aus der E-Mail */
async function neuerCode(email: string) {
  await sendLoginCode(email)
  return mails(email).at(-1)?.variables.code as string
}

/** Ein Code, der sicher nicht stimmt */
const andererCode = (code: string) => ((Number(code) + 1) % 1_000_000).toString().padStart(6, '0')

async function setAccount(id: string, data: Prisma.AccountUpdateInput) {
  return prisma.account.update({ where: { id }, data })
}

async function sitzung(token: string) {
  const req = new Request('http://localhost/api/trpc', { headers: { authorization: `Bearer ${token}` } })
  return createContext({ req, resHeaders: new Headers(), info: {} as never })
}

const einloesen = async (email: string, code: string, angemeldetBleiben = false) =>
  (await callerFor()).authentication.codeEinloesen({ email, code, angemeldetBleiben })
const mitPasswort = async (email: string, password = passwort) =>
  (await callerFor()).authentication.login({ email, password })

beforeEach(() => vi.mocked(sendMail).mockClear())

describe('Login mit Code', () => {
  it('öffnet das Konto genau einmal', async () => {
    const { email, id } = await createAccount('USER')
    const code = await neuerCode(email)
    expect(code).toMatch(/^\d{6}$/)

    const { accessToken, account } = await einloesen(email, code)
    expect(account.id).toBe(id)
    expect(await sitzung(accessToken)).toMatchObject({ authenticated: true, accountId: id })
    await expect(einloesen(email, code)).rejects.toMatchObject(falsch)
  })

  it('gilt bei gleichzeitigen Anfragen nur einmal', async () => {
    const { email } = await createAccount('USER')
    const code = await neuerCode(email)
    const ergebnisse = await Promise.allSettled([1, 2, 3, 4].map(() => einloesen(email, code)))
    expect(ergebnisse.filter(({ status }) => status === 'fulfilled')).toHaveLength(1)
  })

  it('läuft ab', async () => {
    const { email, id } = await createAccount('USER')
    const code = await neuerCode(email)
    await prisma.loginCode.updateMany({ where: { accountId: id }, data: { expiresAt: new Date(Date.now() - 1000) } })
    await expect(einloesen(email, code)).rejects.toMatchObject(falsch)
  })

  it('ist nach zu vielen falschen Versuchen verbraucht', async () => {
    const { email } = await createAccount('USER')
    const code = await neuerCode(email)
    for (let i = 0; i < loginCodeRegeln.maxVersuche; i++) {
      await expect(einloesen(email, andererCode(code))).rejects.toMatchObject(falsch)
    }
    await expect(einloesen(email, code)).rejects.toMatchObject(falsch)
  })

  it('ein neuer Code macht den alten ungültig', async () => {
    const { email } = await createAccount('USER')
    const alt = await neuerCode(email)
    let neu = await neuerCode(email)
    if (neu === alt) neu = await neuerCode(email)
    await expect(einloesen(email, alt)).rejects.toMatchObject(falsch)
    await expect(einloesen(email, neu)).resolves.toBeDefined()
  })

  it('kommt je Stunde nur wenige Male, auch bei gleichzeitigen Anfragen', async () => {
    const { email } = await createAccount('USER')
    await Promise.all(Array.from({ length: loginCodeRegeln.maxProStunde + 3 }, () => sendLoginCode(email)))
    expect(mails(email)).toHaveLength(loginCodeRegeln.maxProStunde)
  })

  it('steht weder in der Datenbank noch in der Aktivität', async () => {
    const { email, id } = await createAccount('USER')
    const code = await neuerCode(email)
    const [eintrag] = await prisma.loginCode.findMany({ where: { accountId: id } })
    expect(JSON.stringify(eintrag)).not.toContain(code)
    expect(mails(email).at(-1)).toMatchObject({ vertraulich: true })
  })

  it('die Antwort ist für jede Adresse gleich', async () => {
    const caller = await callerFor()
    const { email } = await createAccount('USER')
    const { email: verwaltung } = await createAccount('ADMIN')
    for (const adresse of [email, verwaltung, `${randomUUID()}@example.org`]) {
      await expect(caller.authentication.codeAnfordern({ email: adresse })).resolves.toBeUndefined()
      await expect(einloesen(adresse, '000000')).rejects.toMatchObject({
        ...falsch,
        message: 'Der Code stimmt nicht oder gilt nicht mehr. Fordere sonst einen neuen an.',
      })
    }
    await vi.waitFor(() => expect(mails(email)).toHaveLength(1))
  })

  it.each<[string, AccountStatus, boolean]>([
    ['ein offenes Konto wird mit dem Code aktiv', 'OFFEN', true],
    ['ein deaktiviertes Konto bleibt gesperrt', 'DEAKTIVIERT', false],
  ])('%s', async (_name, status, bekommtCode) => {
    const { email, id } = await createAccount('USER', { status })
    const code = await neuerCode(email)
    expect(code !== undefined).toBe(bekommtCode)
    if (bekommtCode) await einloesen(email, code)
    expect(await prisma.account.findUnique({ where: { id } })).toMatchObject({ status: bekommtCode ? 'AKTIV' : status })
  })
})

describe('Getrennte Wege', () => {
  it('Ein Code öffnet kein Konto der Verwaltung', async () => {
    for (const rolle of ['ADMIN', 'GLIEDERUNG_ADMIN'] as const) {
      const { email, id } = await createAccount(rolle)
      expect(await neuerCode(email)).toBeUndefined()
      expect(mails(email)[0]).toMatchObject({ template: 'account-login-verwaltung' })
      expect(await prisma.loginCode.count({ where: { accountId: id } })).toBe(0)
    }
  })

  it('Ein Code von vor dem Wechsel in die Verwaltung gilt nicht mehr, ebenso die Sitzung', async () => {
    const { eigene, admin } = await createWorld()
    const { id, email } = eigene.teilnehmer
    const { accessToken } = await einloesen(email, await neuerCode(email), true)
    const code = await neuerCode(email)

    const { rolle } = await callerFor(admin)
    await rolle.vergeben({
      person: { accountId: id },
      rolleId: ROLLE_GLIEDERUNG_ADMIN,
      ziele: { gliederungIds: [eigene.gliederungId] },
      zeitraum: { von: null, bis: null },
    })
    await expect(einloesen(email, code)).rejects.toMatchObject(falsch)
    expect(await sitzung(accessToken)).toMatchObject({ authenticated: false })
  })

  it('Mit Passwort kommt niemand in ein Konto von Teilnehmenden', async () => {
    const { email, id } = await createAccount('USER')
    await setAccount(id, { password: await hashPassword(passwort) })
    await expect(mitPasswort(email)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    // Ohne das richtige Passwort verrät die Antwort nichts über das Konto
    await expect(mitPasswort(email, 'falsch')).rejects.toMatchObject(falsch)
    await expect(mitPasswort(`${randomUUID()}@example.org`)).rejects.toMatchObject(falsch)
  })

  it('Verwaltung meldet sich mit Passwort an, ohne Passwort hilft auch ein leeres nicht', async () => {
    const { email, id } = await createAccount('ADMIN')
    for (const password of [null, '']) {
      await setAccount(id, { password })
      await expect(mitPasswort(email, '')).rejects.toMatchObject(falsch)
    }
    await setAccount(id, { password: await hashPassword(passwort) })
    expect(await mitPasswort(email)).toEqual({ schritt: 'einrichten', ausweis: expect.any(String) as string })
  })

  it('„Passwort vergessen“ setzt nur in der Verwaltung ein Passwort', async () => {
    const caller = await callerFor()
    const { email, id } = await createAccount('USER')
    await caller.account.requestPasswordReset({ email })
    await vi.waitFor(() => expect(mails(email)).toHaveLength(1))
    expect(mails(email)[0]).toMatchObject({ template: 'account-login-ohne-passwort' })

    const token = randomUUID()
    await setAccount(id, { passwordResetToken: token, passwordResetExpiresAt: new Date(Date.now() + 60_000) })
    expect(await caller.account.validatePasswordResetToken({ token })).toBe(false)
    await expect(caller.account.resetPassword({ token, password: passwort })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
  })

  it('Der Link zum Zurücksetzen läuft ab und gilt einmal', async () => {
    const caller = await callerFor()
    const { email, id } = await createAccount('ADMIN')
    const token = randomUUID()
    await setAccount(id, { passwordResetToken: token, passwordResetExpiresAt: new Date(Date.now() - 1000) })
    await expect(caller.account.resetPassword({ token, password: passwort })).rejects.toThrow()

    await setAccount(id, { passwordResetExpiresAt: new Date(Date.now() + 60_000) })
    await expect(caller.account.resetPassword({ token, password: 'kurz' })).rejects.toThrow()
    await caller.account.resetPassword({ token, password: passwort })
    await expect(caller.account.resetPassword({ token, password: passwort })).rejects.toThrow()
    await expect(mitPasswort(email)).resolves.toBeDefined()
  })
})

describe('Login über das ISC', () => {
  const profil = (email = `${randomUUID()}@example.org`) => ({
    sub: randomUUID(),
    preferred_username: 'test',
    email,
    given_name: 'Ida',
    family_name: 'Iscsen',
  })

  it('Wer neu ist, sieht nur die eigene Anfrage auf eine Gliederung', async () => {
    const { account } = await findOrCreateAccount(profil())
    const caller = await callerFor(account)
    expect(await caller.person.authenticatedGet()).toMatchObject({ role: 'USER', zugang: 'VERWALTUNG' })
    await expect(caller.anmeldung.count({ filter: { type: 'own' } })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(caller.person.list({})).rejects.toMatchObject({ code: 'FORBIDDEN' })

    const gliederung = await createGliederung('Iscstadt')
    await caller.access.requestGliederungAdminCreate({ gliederungId: gliederung.id })
    expect(await caller.access.listOwnGliederungAdminRequests()).toHaveLength(1)

    const { id: requestId } = await prisma.gliederungToAccount.findFirstOrThrow({ where: { accountId: account!.id } })
    await (await callerFor(await createAccount('ADMIN'))).access.requestGliederungAdminDecide({ requestId, decision: true })
    expect(await caller.person.authenticatedGet()).toBeDefined()
    expect(await prisma.account.findUnique({ where: { id: account!.id } })).toMatchObject({ role: 'GLIEDERUNG_ADMIN' })
  })

  it('Eine abgelehnte Person behält den Login der Verwaltung', async () => {
    const { account } = await findOrCreateAccount(profil())
    const gliederung = await createGliederung('Iscdorf')
    await (await callerFor(account)).access.requestGliederungAdminCreate({ gliederungId: gliederung.id })
    const { confirmByGliederungToken } = await prisma.gliederungToAccount.findFirstOrThrow({
      where: { accountId: account!.id },
    })
    const ohneLogin = await callerFor()
    await ohneLogin.access.requestGliederungAdminConfirm({ token: confirmByGliederungToken!, decision: false })
    expect(await prisma.account.findUnique({ where: { id: account!.id } })).toMatchObject({
      role: 'USER',
      zugang: 'VERWALTUNG',
    })
  })

  it('öffnet weder ein Konto von Teilnehmenden noch ein gesperrtes noch eines mit gleicher Adresse', async () => {
    const teilnehmend = await createAccount('USER')
    expect(await findOrCreateAccount(profil(teilnehmend.email.toUpperCase()))).toEqual({ fehler: 'teilnehmend' })
    const verwaltung = await createAccount('ADMIN')
    expect(await findOrCreateAccount(profil(verwaltung.email))).toEqual({ fehler: 'adresse-vergeben' })

    const mitIsc = profil()
    await setAccount(teilnehmend.id, { dlrgOauthId: mitIsc.sub })
    expect(await findOrCreateAccount(mitIsc)).toEqual({ fehler: 'teilnehmend' })
    const gesperrt = profil()
    await setAccount(verwaltung.id, { dlrgOauthId: gesperrt.sub, status: 'DEAKTIVIERT' })
    expect(await findOrCreateAccount(gesperrt)).toEqual({ fehler: 'nicht-aktiv' })
  })
})

describe('Konto zu einer Anmeldung', () => {
  async function anmeldungOhneKonto(email: string, birthday = '2016-02-03') {
    const { eigene } = await createWorld()
    const anmeldung = await createAnmeldung(eigene.ausschreibung.id, eigene.gliederungId)
    await prisma.person.update({ where: { id: anmeldung.personId }, data: { email, birthday: new Date(birthday) } })
    return anmeldung
  }

  it('entsteht mit dem ersten Code und zeigt alle Anmeldungen zur Adresse', async () => {
    const email = `${randomUUID()}@example.org`
    const erste = await anmeldungOhneKonto(email)
    const zweite = await anmeldungOhneKonto(email.toUpperCase())

    const { account } = await einloesen(email, await neuerCode(email))
    expect(account).toMatchObject({ role: 'USER', zugang: 'TEILNEHMEND', person: { firstname: 'Toni' } })
    const anmeldungen = await prisma.anmeldung.findMany({ where: { accountId: account.id } })
    expect(anmeldungen.map(({ id }) => id).sort()).toEqual([erste.id, zweite.id].sort())
  })

  it('gehört bei Erwachsenen der angemeldeten Person', async () => {
    const email = `${randomUUID()}@example.org`
    const { personId } = await anmeldungOhneKonto(email, '1990-01-01')
    const { account } = await einloesen(email, await neuerCode(email))
    expect(account.person.id).toBe(personId)
  })
})

describe('Registrierung für eine Gliederung', () => {
  it('Passwort festlegen und Bestätigung durch die Gliederung gehen in jeder Reihenfolge', async () => {
    const gliederung = await createGliederung('Regstadt')
    const caller = await callerFor()
    for (const zuerstBestaetigt of [true, false]) {
      const email = `${randomUUID()}@example.org`
      await caller.account.gliederungCreate({ email, firstname: 'Rike', lastname: 'Regsen', gliederungId: gliederung.id })
      await vi.waitFor(() => expect(mails(email)).toHaveLength(1))
      const { GliederungToAccount, ...account } = await prisma.account.findUniqueOrThrow({
        where: { email },
        include: { GliederungToAccount: true },
      })
      expect(account).toMatchObject({ role: 'USER', zugang: 'VERWALTUNG', status: 'OFFEN', password: null })

      const schritte = [
        () =>
          caller.access.requestGliederungAdminConfirm({
            token: GliederungToAccount[0]!.confirmByGliederungToken!,
            decision: true,
          }),
        async () => {
          const { passwordResetToken } = await prisma.account.findUniqueOrThrow({ where: { email } })
          await caller.account.resetPassword({ token: passwordResetToken!, password: passwort })
        },
      ]
      for (const schritt of zuerstBestaetigt ? schritte : schritte.reverse()) await schritt()
      expect(await mitPasswort(email)).toMatchObject({ schritt: 'einrichten' })
      expect(await prisma.account.findUniqueOrThrow({ where: { email } })).toMatchObject({ role: 'GLIEDERUNG_ADMIN', status: 'AKTIV' })
    }
  })

  it('Eine vergebene Adresse erfährt nur das Postfach', async () => {
    const { email, id } = await createAccount('USER')
    const gliederung = await createGliederung('Regdorf')
    const daten = { email, firstname: 'Rike', lastname: 'Regsen', gliederungId: gliederung.id }
    await expect((await callerFor()).account.gliederungCreate(daten)).resolves.toBeUndefined()
    await vi.waitFor(() => expect(mails(email)[0]).toMatchObject({ template: 'account-vorhanden' }))
    expect(await prisma.gliederungToAccount.count({ where: { accountId: id } })).toBe(0)
  })
})

it('Ein Token von vor der Trennung gilt nur für die Verwaltung', async () => {
  const [admin, teilnehmend] = await Promise.all([createAccount('ADMIN'), createAccount('USER')])
  expect(await sitzung(signAccount(admin))).toMatchObject({ authenticated: true })
  expect(await sitzung(signAccount({ ...teilnehmend, zugang: 'VERWALTUNG' }))).toMatchObject({ authenticated: false })
})
