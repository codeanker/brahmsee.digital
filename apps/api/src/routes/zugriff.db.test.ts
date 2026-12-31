import XLSX from '@e965/xlsx'
import { dayjs } from '@codeanker/helpers'
import { beforeAll, describe, expect, it } from 'vitest'

import prisma from '../prisma.js'
import type { TokenAccount } from '../authentication.js'
import { baue, leereAuswahl } from '../services/email/inhalt.js'
import { createAccount, createWorld, tokenFor, type World } from '../test/fixtures.js'
import { isFileAccessValid, signFileAccess } from '../util/signedUrl.js'
import { exportRouter, fileRouter, importRouter } from './index.js'

let world: World

beforeAll(async () => {
  world = await createWorld()
  await prisma.anmeldung.updateMany({
    where: { id: { in: [world.eigene.anmeldung.id, world.fremde.anmeldung.id] } },
    data: { status: 'BESTAETIGT' },
  })
})

function request(path: string, account: TokenAccount | undefined, query: Record<string, string>) {
  const params = new URLSearchParams({ jwt: account ? tokenFor(account) : 'x', ...query })
  return exportRouter.request(`${path}?${params.toString()}`)
}

async function rows(response: Response) {
  const workbook = XLSX.read(await response.arrayBuffer())
  return XLSX.utils.sheet_to_json<Record<string, string>>(workbook.Sheets[workbook.SheetNames[0]!]!)
}

describe('Exporte', () => {
  const paths = [
    '/sheet/teilnehmendenliste',
    '/sheet/unterschriftenliste',
    '/sheet/verpflegung',
    '/sheet/fehlende',
    '/archive/photos',
    '/csv/rechnungsimport',
    '/sheet/belegungsplan',
    '/sheet/kuechenliste',
    '/sheet/unvertraeglichkeiten',
    '/sheet/finanzplan',
    '/sheet/buchungen',
    '/csv/abrechnungslauf',
    '/archive/namenslisten',
  ]

  it.each(paths)('%s nur mit Zugang zur Verwaltung', async (path) => {
    const query = { veranstaltungId: world.veranstaltung.id, mode: 'group' }
    const gesperrt = await createAccount('ADMIN', { status: 'DEAKTIVIERT' })

    expect((await request(path, undefined, query)).status).toBe(401)
    expect((await request(path, gesperrt, query)).status).toBe(401)
    expect((await request(path, world.eigene.teilnehmer, query)).status).toBe(403)
  })

  it.each(paths.slice(0, 4))('%s enthält nur die angefragten und erlaubten Ausschreibungen', async (path) => {
    const { eigene, fremde, veranstaltung, admin } = world
    const anzahl = async (account: TokenAccount, query: Record<string, string>) =>
      (await rows(await request(path, account, query))).length

    expect(await anzahl(admin, { veranstaltungId: veranstaltung.id })).toBe(2)
    expect(await anzahl(admin, { unterveranstaltungId: fremde.ausschreibung.id })).toBe(1)
    expect(await anzahl(eigene.leitung, { veranstaltungId: veranstaltung.id })).toBe(1)
    expect(await anzahl(eigene.leitung, { unterveranstaltungId: eigene.ausschreibung.id })).toBe(1)
    expect(await anzahl(eigene.leitung, { unterveranstaltungId: fremde.ausschreibung.id })).toBe(0)
    expect(await anzahl(world.unbestaetigt, { veranstaltungId: veranstaltung.id })).toBe(0)
  })

  it('Nicht erreichte Personen einer E-Mail sieht nur, wer die E-Mail und Adressen sehen darf', async () => {
    const { eigene, fremde, veranstaltung, admin } = world
    const path = '/sheet/rundmail'
    const gescheitert = (anmeldungId: string, gliederungId: string) => ({
      email: `${anmeldungId}@example.org`,
      name: 'Kim Testkind',
      werte: {},
      anmeldungIds: [anmeldungId],
      gliederungIds: [gliederungId],
      stand: 'FEHLGESCHLAGEN' as const,
      grund: 'Postfach voll',
    })
    const schreibe = (gliederungId: string | undefined, empfaenger: ReturnType<typeof gescheitert>[]) =>
      prisma.rundmail.create({
        data: {
          veranstaltungId: veranstaltung.id,
          gliederungId,
          stand: 'GESENDET',
          inhalt: baue.dokument(baue.absatz('Moin')) as object,
          auswahl: leereAuswahl as object,
          empfaenger: { create: empfaenger },
        },
      })
    const vomLand = await schreibe(undefined, [
      gescheitert(eigene.anmeldung.id, eigene.gliederungId),
      gescheitert(fremde.anmeldung.id, fremde.gliederungId),
    ])
    const vonFremden = await schreibe(fremde.gliederungId, [gescheitert(fremde.anmeldung.id, fremde.gliederungId)])
    const vonEigenen = await schreibe(eigene.gliederungId, [gescheitert(eigene.anmeldung.id, eigene.gliederungId)])
    const amLand = { veranstaltungId: veranstaltung.id }
    const beiEigener = { unterveranstaltungId: eigene.ausschreibung.id }

    expect(await rows(await request(path, admin, { ...amLand, rundmail: vomLand.id }))).toHaveLength(2)
    const liste = await rows(await request(path, eigene.leitung, { ...beiEigener, rundmail: vonEigenen.id }))
    expect(liste).toMatchObject([{ Grund: 'Postfach voll', 'E-Mail': `${eigene.anmeldung.id}@example.org` }])

    for (const { id } of [vomLand, vonFremden]) {
      expect((await request(path, eigene.leitung, { ...beiEigener, rundmail: id })).status).toBe(404)
    }
    expect((await request(path, eigene.teilnehmer, { ...amLand, rundmail: vomLand.id })).status).toBe(403)
    expect((await request(path, undefined, { ...amLand, rundmail: vomLand.id })).status).toBe(401)
    expect((await request(path, admin, amLand)).status).toBe(400)
  })

  it('Fehlende enthält nur Bestätigte, die noch nicht abgehakt sind', async () => {
    const { admin, eigene, fremde, veranstaltung } = world
    await prisma.anwesenheit.create({ data: { anmeldungId: eigene.anmeldung.id, daSeit: new Date() } })
    await prisma.anwesenheit.create({ data: { anmeldungId: fremde.anmeldung.id, kommtGegen: '18:00' } })
    const zeilen = await rows(await request('/sheet/fehlende', admin, { veranstaltungId: veranstaltung.id }))
    await prisma.anwesenheit.deleteMany({
      where: { anmeldungId: { in: [eigene.anmeldung.id, fremde.anmeldung.id] } },
    })
    expect(zeilen).toHaveLength(1)
    expect(zeilen[0]).toMatchObject({ Gliederung: 'Beispielhausen', 'Kommt gegen': '18:00' })
  })

  it('Rechnungsimport enthält nur erlaubte Anmeldungen', async () => {
    const zeilen = async (account: TokenAccount) => {
      const response = await request('/csv/rechnungsimport', account, { veranstaltungId: world.veranstaltung.id })
      return (await response.text()).split('\r\n').length - 1
    }
    expect(await zeilen(world.admin)).toBe(2)
    expect(await zeilen(world.eigene.leitung)).toBe(1)
  })

  it('Auswahl nach Status und Alter bei Beginn', async () => {
    const { admin, eigene, veranstaltung } = world
    const { beginn } = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } })
    const query = { unterveranstaltungId: eigene.ausschreibung.id }
    const geboren = (jahre: number, tage: number) =>
      prisma.person.update({
        where: { id: eigene.anmeldung.person.id },
        data: { birthday: dayjs(beginn).subtract(jahre, 'year').add(tage, 'day').toDate() },
      })
    const treffer = async (auswahl: Record<string, string>) => {
      const zahlen = paths.slice(0, 2).map(async (path) => (await rows(await request(path, admin, { ...query, ...auswahl }))).length)
      return Promise.all(zahlen)
    }

    await geboren(16, 1)
    expect(await treffer({ alter: 'UNTER_16' })).toEqual([1, 1])
    expect(await treffer({ alter: 'UNTER_18' })).toEqual([0, 0])
    await geboren(16, 0)
    expect(await treffer({ alter: 'UNTER_16' })).toEqual([0, 0])
    expect(await treffer({ alter: 'UNTER_18' })).toEqual([1, 1])
    await geboren(18, 0)
    expect(await treffer({ alter: 'AB_18' })).toEqual([1, 1])

    expect(await treffer({ status: 'OFFEN' })).toEqual([0, 0])
    expect((await request(paths[0]!, admin, { ...query, status: 'x' })).status).toBe(400)
  })

  it('Jeder Download steht im Protokoll, ein abgelehnter nicht', async () => {
    const { admin, eigene, veranstaltung } = world
    const where = { description: 'Verpflegung heruntergeladen' }
    await prisma.activity.deleteMany({ where })
    await request('/sheet/verpflegung', eigene.teilnehmer, { veranstaltungId: veranstaltung.id })
    expect(await prisma.activity.count({ where })).toBe(0)
    await request('/sheet/verpflegung', admin, { veranstaltungId: veranstaltung.id })
    expect(await prisma.activity.findMany({ where, select: { causerId: true, subjectId: true } })).toEqual([
      { causerId: admin.id, subjectId: veranstaltung.id },
    ])
  })

  it('Abrechnungsläufe gibt es erst festgeschrieben als Datei und nur für die ganze Veranstaltung', async () => {
    const { admin, eigene } = world
    const { veranstaltung } = await createWorld()
    const query = { veranstaltungId: veranstaltung.id }
    const { id: lauf } = await prisma.abrechnungslauf.create({
      data: {
        ...query,
        nummer: 1,
        rechnungsdatum: new Date('2027-05-01'),
        positionen: {
          create: {
            person: 'Kim Testkind',
            art: 'ANMELDUNG',
            datum: new Date('2027-04-01'),
            gliederungEdv: '0101',
            gliederungName: 'Muster/stadt',
            regel: 'Beitrag',
            beitrag: 5000,
            storno: 0,
            tshirt: 0,
            tshirtStueck: 0,
            email: 'kim@example.org',
          },
        },
      },
    })
    const lade = (path: string, account = admin) => request(path, account, { ...query, lauf })
    expect((await lade('/csv/abrechnungslauf')).status).toBe(404)
    await prisma.abrechnungslauf.update({ where: { id: lauf }, data: { stand: 'FESTGESCHRIEBEN' } })

    for (const path of ['/csv/abrechnungslauf', '/archive/namenslisten']) {
      expect((await lade(path, eigene.leitung)).status).toBe(403)
      expect((await request(path, admin, { ...query, veranstaltungId: world.veranstaltung.id, lauf })).status).toBe(404)
      expect((await request(path, admin, { ...query, lauf: 'x' })).status).toBe(400)
      expect((await lade(path)).ok).toBe(true)
    }
    expect(await (await lade('/csv/abrechnungslauf')).text()).toContain('50,00')
    expect((await prisma.abrechnungslauf.findUniqueOrThrow({ where: { id: lauf } })).exportiertAm).not.toBeNull()
    for (const path of ['/sheet/finanzplan', '/sheet/buchungen']) {
      expect((await request(path, eigene.leitung, query)).status).toBe(403)
      expect((await request(path, admin, query)).ok).toBe(true)
    }
  })

  it('Belegungsplan und Küchenliste je Recht', async () => {
    const { admin, eigene, veranstaltung } = world
    const query = { veranstaltungId: veranstaltung.id }
    const { raeume } = await prisma.unterkunft.create({
      data: { name: 'Waldhaus', ...query, raeume: { create: { name: 'Zimmer 1', art: 'ZIMMER', plaetze: 4 } } },
      include: { raeume: true },
    })
    await prisma.belegung.create({
      data: { schlafraumId: raeume[0]!.id, unterveranstaltungId: eigene.ausschreibung.id, divers: 3 },
    })
    expect(await rows(await request('/sheet/belegungsplan', admin, query))).toMatchObject([
      { Unterkunft: 'Waldhaus', Raum: 'Zimmer 1', 'Belegt von': 'Musterstadt', Divers: 3, Frei: 1 },
    ])
    // Der Plan zeigt alle Gliederungen, deshalb reicht die Rolle für eine nicht
    expect((await request('/sheet/belegungsplan', eigene.leitung, query)).status).toBe(403)
    expect((await request('/sheet/belegungsplan', eigene.teilnehmer, query)).status).toBe(403)

    const gliederungen = async (account: TokenAccount) => {
      const workbook = XLSX.read(await (await request('/sheet/kuechenliste', account, query)).arrayBuffer())
      return XLSX.utils
        .sheet_to_json<Record<string, string>>(workbook.Sheets['Nach Gliederung']!)
        .map(({ Gliederung }) => Gliederung)
    }
    expect(await gliederungen(admin)).toEqual(['Beispielhausen', 'Musterstadt'])
    expect(await gliederungen(eigene.leitung)).toEqual(['Musterstadt'])
    expect((await request('/sheet/kuechenliste', eigene.teilnehmer, query)).status).toBe(403)
  })

  it('Unverträglichkeiten enthalten die gefilterten Personen der eigenen Gliederungen', async () => {
    const { admin, eigene, fremde, veranstaltung } = world
    const person = { nahrungsmittelIntoleranzen: ['GLUTEN' as const], weitereIntoleranzen: ['Nüsse'] }
    await prisma.person.update({ where: { id: eigene.anmeldung.person.id }, data: person })
    await prisma.person.update({
      where: { id: fremde.anmeldung.person.id },
      data: { ...person, nahrungsmittelIntoleranzen: ['LAKTOSE'] },
    })
    const zeilen = async (account: TokenAccount, filter: Record<string, string> = {}) =>
      (await rows(await request('/sheet/unvertraeglichkeiten', account, { veranstaltungId: veranstaltung.id, ...filter }))).map(
        ({ Gliederung, Unverträglichkeit }) => [Gliederung, Unverträglichkeit]
      )
    const eigeneZeile = ['Musterstadt', 'Gluten, Nüsse']
    expect(await zeilen(admin)).toHaveLength(2)
    expect(await zeilen(admin, { art: 'WEITERE' })).toHaveLength(2)
    expect(await zeilen(admin, { art: 'GLUTEN' })).toEqual([eigeneZeile])
    expect(await zeilen(admin, { gliederung: eigene.ausschreibung.id })).toEqual([eigeneZeile])
    expect(await zeilen(eigene.leitung)).toEqual([eigeneZeile])
  })

  it('Einsätze der Zelte nur mit Zugang zu den Stammdaten', async () => {
    expect((await request('/sheet/zelteinsaetze', world.admin, {})).status).toBe(201)
    expect((await request('/sheet/zelteinsaetze', world.eigene.teilnehmer, {})).status).toBe(403)
    expect((await request('/sheet/zelteinsaetze', undefined, {})).status).toBe(401)
  })

  it('Fotos für die Automatisierung nur als ADMIN', async () => {
    const query = { veranstaltungId: world.veranstaltung.id, mode: 'flat' }
    expect((await request('/archive/photos', world.eigene.leitung, query)).status).toBe(403)
  })
})

describe('Import', () => {
  it('nur als ADMIN', async () => {
    const path = `/anmeldungen/${world.eigene.ausschreibung.id}`
    const send = (headers: Record<string, string>) =>
      importRouter.request(path, { method: 'POST', body: new FormData(), headers })

    expect((await send({})).status).toBe(401)
    expect((await send({ Authorization: `Bearer ${tokenFor(world.eigene.leitung)}` })).status).toBe(401)
    expect((await send({ Authorization: `Bearer ${tokenFor(world.admin)}` })).status).toBe(201)
  })
})

describe('Dateien', () => {
  it('Download nur mit gültigem Link', async () => {
    const id = world.eigene.anmeldung.person.photoId!
    const andere = world.fremde.anmeldung.person.photoId!

    expect((await fileRouter.request(`/download/LOCAL/${id}`)).status).toBe(403)
    expect((await fileRouter.request(`/download/LOCAL/${id}?${signFileAccess(andere, 60).toString()}`)).status).toBe(403)
    expect((await fileRouter.request(`/download/LOCAL/${id}?${signFileAccess(id, -60).toString()}`)).status).toBe(403)

    const unbekannt = crypto.randomUUID()
    expect((await fileRouter.request(`/download/LOCAL/${unbekannt}?${signFileAccess(unbekannt, 60).toString()}`)).status).toBe(404)
  })

  it('Der Link lässt sich nicht verlängern', () => {
    const params = Object.fromEntries(signFileAccess('datei', 60))
    expect(isFileAccessValid('datei', params)).toBe(true)
    expect(isFileAccessValid('datei', { ...params, expires: String(Number(params.expires) + 1) })).toBe(false)
    expect(isFileAccessValid('datei', params, Date.now() + 61_000)).toBe(false)
  })
})

describe('Dateien je Rolle', () => {
  it('Adressen und Notfallkontakte stehen nur in Dateien, wenn die Rolle sie erlaubt', async () => {
    const veranstaltungId = world.veranstaltung.id
    const mitRolle = async (name: string) => {
      const account = await createAccount('USER')
      const { id: rolleId } = await prisma.rolle.findUniqueOrThrow({ where: { name } })
      await prisma.account.update({
        where: { id: account.id },
        data: { zugang: 'VERWALTUNG', rollen: { create: { rolleId, veranstaltungId } } },
      })
      return { id: account.id, zugang: 'VERWALTUNG' as const, sitzung: 0 }
    }
    const [kueche, kiosk, finanzen, sanitaet] = await Promise.all(
      ['Küche', 'Kiosk', 'Finanzen', 'Sanitätsdienst'].map(mitRolle)
    )
    const status = async (account: TokenAccount | undefined, path: string) =>
      (await request(path, account, { veranstaltungId })).status

    expect(await status(kueche, '/sheet/verpflegung')).toBeLessThan(300)
    expect(await status(kueche, '/sheet/teilnehmendenliste')).toBe(403)
    expect(await status(kueche, '/csv/rechnungsimport')).toBe(403)
    expect(await status(kiosk, '/sheet/verpflegung')).toBe(403)

    const liste = async (account: TokenAccount | undefined) =>
      rows(await request('/sheet/teilnehmendenliste', account, { veranstaltungId }))
    const [ohne] = await liste(finanzen)
    expect(ohne).toMatchObject({ Email: 'kim@example.org' })
    expect(ohne).not.toHaveProperty('NF 1 Telefon')
    expect((await liste(sanitaet))[0]).toMatchObject({ Telefon: '000', 'NF 1 Telefon': '000' })
  })
})
