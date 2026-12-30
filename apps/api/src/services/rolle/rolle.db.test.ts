import { beforeEach, describe, expect, it, vi } from 'vitest'

import prisma from '../../prisma.js'
import { ROLLE_BETREUUNG, ROLLE_GLIEDERUNG_ADMIN } from '../../rechte.js'
import { sendMail } from '../../util/mail.js'
import { heute } from '../../util/zugriff.js'
import {
  callerFor,
  createAccount,
  createUnterveranstaltung,
  createVeranstaltung,
  createWorld,
  day,
  type World,
} from '../../test/fixtures.js'

type Caller = Awaited<ReturnType<typeof callerFor>>
type Aufruf = (caller: Caller) => Promise<unknown>

let world: World
let admin: Caller
let leitung: Caller

beforeEach(async () => {
  world = await createWorld()
  admin = await callerFor(world.admin)
  leitung = await callerFor(world.eigene.leitung)
})

const rolleId = async (name: string) => (await prisma.rolle.findUniqueOrThrow({ where: { name } })).id
const verboten = { code: 'FORBIDDEN' }
const immer = { von: null, bis: null }
const inTagen = (tage: number) => new Date(heute().getTime() + tage * day)

/** Ein Account der Verwaltung ohne Gliederung, dem die Rolle gehört */
async function mitRolle(
  name: string,
  { veranstaltungId = world.veranstaltung.id, ...zeitraum }: { veranstaltungId?: string | null; von?: Date; bis?: Date } = {}
) {
  const account = await createAccount('USER')
  await prisma.account.update({ where: { id: account.id }, data: { zugang: 'VERWALTUNG' } })
  await prisma.rollenvergabe.create({
    data: { accountId: account.id, rolleId: await rolleId(name), veranstaltungId, ...zeitraum },
  })
  return { account, caller: await callerFor({ ...account, zugang: 'VERWALTUNG' }) }
}

const erlaubt = async (caller: Caller, aufruf: Aufruf) =>
  aufruf(caller).then(
    () => true,
    (error: { code?: string }) => {
      expect(['FORBIDDEN', 'NOT_FOUND']).toContain(error.code)
      return false
    }
  )

describe('Rollen zum Start', () => {
  it('erlauben genau die Bereiche, die in der Rolle stehen', async () => {
    const { veranstaltung, eigene } = world
    const veranstaltungId = veranstaltung.id
    await prisma.anmeldung.update({ where: { id: eigene.anmeldung.id }, data: { status: 'BESTAETIGT' } })

    const aufrufe = {
      anmeldungen: async (c: Caller) => {
        const { total } = await c.anmeldung.list({ filter: { scope: { type: 'veranstaltung', veranstaltungId } } })
        if (total === 0) throw Object.assign(new Error('leer'), { code: 'NOT_FOUND' })
      },
      entscheiden: (c: Caller) => c.anmeldung.verwaltungAnnehmen({ anmeldungId: world.fremde.anmeldung.id }),
      programm: (c: Caller) => c.program.list({ veranstaltungId }),
      programmAendern: (c: Caller) => c.program.searchLocation('x'),
      anwesenheit: (c: Caller) => c.anwesenheit.abhaken({ anmeldungIds: [eigene.anmeldung.id], da: true }),
      exporte: (c: Caller) => c.veranstaltung.exporte({ veranstaltungId }),
      einstellungen: (c: Caller) => c.veranstaltung.verwaltungPatch({ id: veranstaltungId, data: {} }),
      marketing: (c: Caller) => c.unterveranstaltung.marketingGet({ id: eigene.ausschreibung.id }),
    }
    const erwartet: Record<string, (keyof typeof aufrufe)[]> = {
      Veranstaltungsleitung: Object.keys(aufrufe) as (keyof typeof aufrufe)[],
      Anmeldebüro: ['anmeldungen', 'entscheiden', 'programm', 'exporte', 'marketing'],
      Finanzen: ['anmeldungen', 'programm', 'exporte', 'marketing'],
      Unterbringung: ['anmeldungen', 'exporte'],
      Küche: ['programm', 'exporte'],
      Kiosk: ['programm'],
      Sanitätsdienst: ['anmeldungen', 'programm', 'anwesenheit', 'exporte'],
      'Vor Ort': ['anmeldungen', 'programm', 'anwesenheit'],
    }

    for (const [name, bereiche] of Object.entries(erwartet)) {
      await prisma.anmeldung.update({ where: { id: world.fremde.anmeldung.id }, data: { status: 'OFFEN' } })
      const { caller } = await mitRolle(name)
      const offen: string[] = []
      for (const [bereich, aufruf] of Object.entries(aufrufe)) {
        if (await erlaubt(caller, aufruf)) offen.push(bereich)
      }
      expect({ name, offen: offen.sort() }).toEqual({ name, offen: [...bereiche].sort() })
    }
  })

  it('gelten nur in der Veranstaltung, für die sie vergeben sind', async () => {
    const andere = await createVeranstaltung()
    const ausschreibung = await createUnterveranstaltung(andere.id, world.eigene.gliederungId)
    const { caller } = await mitRolle('Veranstaltungsleitung')

    expect((await caller.veranstaltung.list()).map(({ id }) => id)).toEqual([world.veranstaltung.id])
    for (const aufruf of [
      () => caller.veranstaltung.verwaltungGet({ id: andere.id }),
      () => caller.unterveranstaltung.verwaltungGet({ id: ausschreibung.id }),
      () => caller.program.list({ veranstaltungId: andere.id }),
    ]) {
      await expect(aufruf()).rejects.toMatchObject({ code: 'NOT_FOUND' })
    }
    await expect(caller.veranstaltung.verwaltungPatch({ id: andere.id, data: {} })).rejects.toMatchObject(verboten)

    const { caller: ueberall } = await mitRolle('Veranstaltungsleitung', { veranstaltungId: null })
    await expect(ueberall.veranstaltung.verwaltungGet({ id: andere.id })).resolves.toMatchObject({ id: andere.id })
    // Accounts und Rollen bleiben beim System Admin
    await expect(ueberall.rolle.list()).rejects.toMatchObject(verboten)
    await expect(ueberall.account.verwaltungList({})).rejects.toMatchObject(verboten)
  })

  it('zeigen Gesundheit und Kontakt nur mit dem passenden Recht', async () => {
    const { eigene, veranstaltung } = world
    const eingabe = {
      anmeldungId: eigene.anmeldung.id,
      scope: { type: 'veranstaltung', veranstaltungId: veranstaltung.id } as const,
    }
    const { caller: finanzen } = await mitRolle('Finanzen')
    const { caller: unterbringung } = await mitRolle('Unterbringung')
    const { caller: sanitaet } = await mitRolle('Sanitätsdienst')

    expect((await finanzen.anmeldung.detail(eingabe)).person).toMatchObject({
      email: 'kim@example.org',
      telefon: '',
      notfallkontakte: [],
    })
    expect((await unterbringung.anmeldung.detail(eingabe)).person).toMatchObject({ email: '', notfallkontakte: [] })
    expect((await unterbringung.person.get({ id: eigene.anmeldung.personId })).notfallkontakte).toEqual([])
    const voll = await sanitaet.anmeldung.detail(eingabe)
    expect(voll.person).toMatchObject({ telefon: '000', notfallkontakte: [{ firstname: 'Toni' }] })
    expect(voll.darf).toEqual({ bearbeiten: false, entscheiden: false, abmelden: false, stornoAendern: false, unterbringen: false })
  })

  it('Verdeckte Angaben gehen beim Speichern nicht verloren', async () => {
    const rolle = await admin.rolle.create({ name: 'Nur Namen', beschreibung: '', geltung: 'VERANSTALTUNG', vorlageId: null })
    await admin.rolle.patch({
      id: rolle.id,
      data: { name: 'Nur Namen', beschreibung: '', geltung: 'VERANSTALTUNG', rechte: ['anmeldungen.bearbeiten'] },
    })
    const { caller } = await mitRolle('Nur Namen')
    const { personId } = world.eigene.anmeldung

    await caller.person.patch({ id: personId, data: { firstname: 'Kimi', telefon: '', notfallkontaktPersonen: [] } })
    const person = await prisma.person.findUniqueOrThrow({ where: { id: personId }, include: { notfallkontakte: true } })
    expect(person).toMatchObject({ firstname: 'Kimi', telefon: '000' })
    expect(person.notfallkontakte).toHaveLength(1)
  })
})

describe('Rollen in einer Gliederung', () => {
  it('Betreuung liest Anmeldungen und hakt ab, ändert aber nichts', async () => {
    const { eigene, veranstaltung } = world
    await prisma.gliederungToAccount.updateMany({
      where: { accountId: eigene.leitung.id },
      data: { rolleId: ROLLE_BETREUUNG },
    })
    await prisma.anmeldung.update({ where: { id: eigene.anmeldung.id }, data: { status: 'BESTAETIGT' } })
    const betreuung = await callerFor(eigene.leitung)
    const anmeldungId = eigene.anmeldung.id

    const { data } = await betreuung.anmeldung.list({
      filter: { scope: { type: 'veranstaltung', veranstaltungId: veranstaltung.id } },
    })
    expect(data.map(({ id }) => id)).toEqual([anmeldungId])
    await betreuung.anwesenheit.abhaken({ anmeldungIds: [anmeldungId], da: true })
    for (const aufruf of [
      () => betreuung.anmeldung.verwaltungStorno({ anmeldungId }),
      () => betreuung.anmeldung.notizCreate({ anmeldungId, text: 'x' }),
      () => betreuung.unterveranstaltung.verwaltungPatch({ id: eigene.ausschreibung.id, data: {} }),
      () => betreuung.rolle.vergebbar({ gliederungId: eigene.gliederungId }),
      () => betreuung.access.listAllGliederungAdminRequests({}),
    ]) {
      await expect(aufruf()).rejects.toMatchObject(verboten)
    }
  })

  it('gelten vom ersten bis zum letzten Tag', async () => {
    const { leitung: account } = world.eigene
    const setze = (von: Date | null, bis: Date | null) =>
      prisma.gliederungToAccount.updateMany({ where: { accountId: account.id }, data: { von, bis } })
    const geht = async () => erlaubt(await callerFor(account), (caller) => caller.veranstaltung.list())

    await setze(heute(), heute())
    expect(await geht()).toBe(true)
    await setze(inTagen(1), null)
    expect(await geht()).toBe(false)
    await setze(null, inTagen(-1))
    expect(await geht()).toBe(false)
    // Die eigenen Anmeldungen bleiben erreichbar
    await expect((await callerFor(account)).person.list({})).resolves.toMatchObject({ total: 1 })

    const { caller } = await mitRolle('Kiosk', { bis: inTagen(-1) })
    await expect(caller.veranstaltung.list()).rejects.toMatchObject(verboten)
  })

  it('zählen nicht mit dem Login per Code', async () => {
    const { leitung: account } = world.eigene
    await prisma.account.update({ where: { id: account.id }, data: { role: 'USER', zugang: 'TEILNEHMEND' } })
    const caller = await callerFor({ ...account, zugang: 'TEILNEHMEND' })
    await expect(caller.veranstaltung.list()).rejects.toMatchObject(verboten)
  })
})

describe('Rollen vergeben', () => {
  it('Niemand gibt Rechte weiter, die er oder sie nicht hat', async () => {
    const { veranstaltung, eigene, fremde } = world
    const person = { accountId: fremde.teilnehmer.id }
    const { caller: chefin } = await mitRolle('Veranstaltungsleitung')
    const { caller: buero } = await mitRolle('Anmeldebüro')
    const kueche = await rolleId('Küche')
    const hier = { veranstaltungIds: [veranstaltung.id] }

    for (const [caller, eingabe] of [
      [buero, { rolleId: kueche, ziele: hier }],
      [chefin, { rolleId: kueche, ziele: 'alle' as const }],
      [chefin, { rolleId: kueche, ziele: { veranstaltungIds: [(await createVeranstaltung()).id] } }],
      [chefin, { rolleId: ROLLE_GLIEDERUNG_ADMIN, ziele: { gliederungIds: [eigene.gliederungId] } }],
      [leitung, { rolleId: kueche, ziele: hier }],
      [leitung, { rolleId: ROLLE_BETREUUNG, ziele: { gliederungIds: [fremde.gliederungId] } }],
    ] as const) {
      const ziele = eingabe.ziele as Parameters<Caller['rolle']['vergeben']>[0]['ziele']
      await expect(caller.rolle.vergeben({ person, ...eingabe, ziele, zeitraum: immer })).rejects.toMatchObject(verboten)
    }
    expect(await prisma.rollenvergabe.count({ where: { accountId: person.accountId } })).toBe(0)

    // Eine Rolle mit mehr Rechten als den eigenen lässt sich auch in der eigenen Gliederung nicht vergeben
    const { id: maechtig } = await admin.rolle.create({ name: 'Mehr Rechte', beschreibung: '', geltung: 'GLIEDERUNG', vorlageId: ROLLE_GLIEDERUNG_ADMIN })
    const { rechte } = await admin.rolle.get({ id: maechtig })
    await admin.rolle.patch({
      id: maechtig,
      data: { name: 'Mehr Rechte', beschreibung: '', geltung: 'GLIEDERUNG', rechte: [...rechte, 'finanzen.bearbeiten'] },
    })
    const vergebbar = await leitung.rolle.vergebbar({ gliederungId: eigene.gliederungId })
    expect(vergebbar.map(({ id }) => id).sort()).toEqual([ROLLE_BETREUUNG, ROLLE_GLIEDERUNG_ADMIN].sort())

    await chefin.rolle.vergeben({ person, rolleId: kueche, ziele: hier, zeitraum: immer })
    await expect(
      prisma.account.findUniqueOrThrow({ where: { id: person.accountId } })
    ).resolves.toMatchObject({ role: 'USER', zugang: 'VERWALTUNG' })
  })

  it('Unbekannte Adressen bekommen ein Konto und einen Link für das Passwort', async () => {
    const person = { email: 'unbekannt@example.org', firstname: 'Neu', lastname: 'Person' }
    await prisma.account.deleteMany({ where: { email: person.email } })
    vi.mocked(sendMail).mockClear()
    const zeitraum = { von: heute(), bis: inTagen(30) }
    await leitung.rolle.vergeben({
      person,
      rolleId: ROLLE_BETREUUNG,
      ziele: { gliederungIds: [world.eigene.gliederungId] },
      zeitraum,
    })

    const account = await prisma.account.findUniqueOrThrow({
      where: { email: person.email },
      include: { GliederungToAccount: true },
    })
    expect(account).toMatchObject({ role: 'GLIEDERUNG_ADMIN', zugang: 'VERWALTUNG', status: 'OFFEN' })
    expect(account.GliederungToAccount).toMatchObject([
      { rolleId: ROLLE_BETREUUNG, confirmedByGliederung: true, ...zeitraum },
    ])
    expect(sendMail).toHaveBeenCalledTimes(1)
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: person.email, template: 'rolle-vergeben', vertraulich: true })
    )
    expect(JSON.stringify(vi.mocked(sendMail).mock.calls)).toContain(account.passwordResetToken)
  })

  it('Eine Anfrage lässt sich mit einer anderen Rolle bestätigen', async () => {
    const { id: requestId } = await prisma.gliederungToAccount.findFirstOrThrow({
      where: { accountId: world.unbestaetigt.id },
    })
    const kueche = await rolleId('Küche')
    await expect(
      leitung.access.requestGliederungAdminDecide({ requestId, decision: true, rolleId: kueche })
    ).rejects.toMatchObject(verboten)
    await leitung.access.requestGliederungAdminDecide({ requestId, decision: true, rolleId: ROLLE_BETREUUNG })
    await expect(prisma.gliederungToAccount.findUniqueOrThrow({ where: { id: requestId } })).resolves.toMatchObject({
      rolleId: ROLLE_BETREUUNG,
      confirmedByGliederung: true,
    })
  })

  it('Entziehen nimmt den Zugang wieder weg, die eigenen Rollen bleiben unberührt', async () => {
    const { eigene } = world
    const { data } = await leitung.rolle.vergaben({ ausschnitt: { gliederungId: eigene.gliederungId }, table: {} })
    expect(data).toMatchObject([{ account: { id: eigene.leitung.id }, selbst: true, aenderbar: false }])
    const { art, id } = data[0]!
    const vergabe = { art: art as 'gliederung', id }
    await expect(leitung.rolle.vergabeRemove(vergabe)).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect((await callerFor(world.fremde.leitung)).rolle.vergabeRemove(vergabe)).rejects.toMatchObject(verboten)

    await admin.rolle.vergabeRemove(vergabe)
    await expect(prisma.account.findUniqueOrThrow({ where: { id: eigene.leitung.id } })).resolves.toMatchObject({
      role: 'USER',
      zugang: 'TEILNEHMEND',
    })
  })

  it('Das Team zeigt nur, wer die Einstellungen sehen darf', async () => {
    const { caller: chefin, account } = await mitRolle('Veranstaltungsleitung')
    await mitRolle('Kiosk', { bis: inTagen(-3) })
    const ausschnitt = { veranstaltungId: world.veranstaltung.id }

    const team = await chefin.rolle.vergaben({ ausschnitt, table: { filter: { person: account.email } } })
    expect(team.data).toHaveLength(1)
    const abgelaufen = await chefin.rolle.vergaben({ ausschnitt, table: { filter: { befristung: 'abgelaufen' } } })
    expect(abgelaufen.data).toMatchObject([{ rolle: { name: 'Kiosk' }, aktiv: false, aenderbar: true }])

    await expect(chefin.rolle.vergaben({ ausschnitt: {}, table: {} })).rejects.toMatchObject(verboten)
    await expect(leitung.rolle.vergaben({ ausschnitt, table: {} })).rejects.toMatchObject(verboten)
    await expect(
      leitung.rolle.vergaben({ ausschnitt: { gliederungId: world.fremde.gliederungId }, table: {} })
    ).rejects.toMatchObject(verboten)
  })

  it('Ein Team lässt sich in die nächste Veranstaltung übernehmen', async () => {
    // Als Vorlage dient die letzte Veranstaltung mit Team. Das muss die aus diesem Test sein.
    await prisma.veranstaltung.update({
      where: { id: world.veranstaltung.id },
      data: { beginn: new Date(world.veranstaltung.beginn.getTime() + 100 * day) },
    })
    const naechste = await prisma.veranstaltung.create({
      data: {
        name: 'Nächstes Jahr',
        beginn: new Date(world.veranstaltung.beginn.getTime() + 360 * day),
        ende: new Date(world.veranstaltung.ende.getTime() + 360 * day),
        meldebeginn: new Date(),
        meldeschluss: new Date(),
        maxTeilnehmende: 10,
        teilnahmegebuehr: 10_00,
      },
    })
    const { account } = await mitRolle('Küche', { bis: inTagen(20) })
    const { beginn } = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: world.veranstaltung.id } })

    expect(await admin.rolle.teamVorlage({ veranstaltungId: naechste.id })).toMatchObject({
      id: world.veranstaltung.id,
      personen: 1,
    })
    expect(await admin.rolle.teamUebernehmen({ veranstaltungId: naechste.id })).toEqual({ uebernommen: 1 })
    const [neu] = await prisma.rollenvergabe.findMany({ where: { veranstaltungId: naechste.id } })
    expect(neu).toMatchObject({
      accountId: account.id,
      bis: new Date(inTagen(20).getTime() + naechste.beginn.getTime() - beginn.getTime()),
    })
    expect(await admin.rolle.teamVorlage({ veranstaltungId: naechste.id })).toBeNull()
  })
})

describe('System Admin', () => {
  const patch = (caller: Caller, { id, email }: { id: string; email: string }, systemAdmin: boolean) =>
    caller.account.verwaltungPatch({ id, data: { email, systemAdmin } })
  const stand = (id: string) =>
    prisma.account.findUniqueOrThrow({ where: { id }, select: { role: true, zugang: true } })

  it('Danach gelten wieder die Rollen, die es vorher gab', async () => {
    const { leitung: person } = world.eigene
    await patch(admin, person, true)
    expect(await stand(person.id)).toEqual({ role: 'ADMIN', zugang: 'VERWALTUNG' })
    await patch(admin, person, false)
    expect(await stand(person.id)).toEqual({ role: 'GLIEDERUNG_ADMIN', zugang: 'VERWALTUNG' })
    expect((await admin.account.verwaltungGet({ id: person.id })).zugriffe).toHaveLength(1)

    const { account } = await mitRolle('Küche')
    await patch(admin, account, true)
    await patch(admin, account, false)
    expect(await stand(account.id)).toEqual({ role: 'USER', zugang: 'VERWALTUNG' })
  })

  it('Nur andere System Admins ändern das', async () => {
    const { caller: chefin, account } = await mitRolle('Veranstaltungsleitung', { veranstaltungId: null })
    await expect(patch(chefin, account, true)).rejects.toMatchObject(verboten)
    await expect(patch(leitung, world.eigene.leitung, true)).rejects.toMatchObject(verboten)
    await expect(patch(admin, world.admin, false)).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await patch(admin, world.admin, true)
  })
})

describe('Rollen pflegen', () => {
  it('Nur System Admins legen Rollen an, ändern und löschen sie', async () => {
    const daten = { name: 'Programmteam', beschreibung: 'Plant das Programm', geltung: 'VERANSTALTUNG' as const }
    const { caller: chefin } = await mitRolle('Veranstaltungsleitung', { veranstaltungId: null })
    await expect(chefin.rolle.create({ ...daten, vorlageId: null })).rejects.toMatchObject(verboten)

    const { id } = await admin.rolle.create({ ...daten, vorlageId: await rolleId('Küche') })
    await expect(admin.rolle.create({ ...daten, name: 'programmteam', vorlageId: null })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    // Aktivität wirkt nur mit einer Rolle für die Plattform, Einzelrechte nur ab „ansehen“
    const rechte = ['programm.bearbeiten', 'aktivitaet.ansehen', 'finanzen.freigeben']
    await admin.rolle.patch({ id, data: { ...daten, rechte } })
    expect((await admin.rolle.get({ id })).rechte).toEqual(['programm.ansehen', 'programm.bearbeiten'])
    await expect(admin.rolle.patch({ id, data: { ...daten, rechte: ['accounts.bearbeiten'] } })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })

    await mitRolle('Programmteam')
    await expect(admin.rolle.remove({ id })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await prisma.rollenvergabe.deleteMany({ where: { rolleId: id } })
    await admin.rolle.remove({ id })
    await expect(admin.rolle.remove({ id: ROLLE_GLIEDERUNG_ADMIN })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })
})
