import { readFile } from 'node:fs/promises'

import XLSX from '@e965/xlsx'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import prisma from '../../prisma.js'
import { exportRouter } from '../../routes/exports/index.js'
import { callerFor, createWorld, day, tokenFor, type World } from '../../test/fixtures.js'
import * as mail from '../../util/mail.js'
import { sendeZurAnmeldung } from '../email/automatisch.js'
import { baue, leereAuswahl } from '../email/inhalt.js'
import { erinnereAnFotos } from '../email/planer.js'

const verschickt = vi.spyOn(mail, 'sendMail').mockResolvedValue({ to: '' } as never)
const letzteMail = () => {
  const { text = '', variables } = verschickt.mock.calls.at(-1)![0]
  return `${text}\n${String(variables.inhalt)}`
}

let world: World
let admin: Awaited<ReturnType<typeof callerFor>>
let veranstaltungId: string

const frageAb = (fotoAbfragen: boolean) => prisma.veranstaltung.update({ where: { id: veranstaltungId }, data: { fotoAbfragen } })
const ohneFoto = () =>
  prisma.person.update({ where: { id: world.eigene.anmeldung.personId }, data: { photo: { disconnect: true } } })

beforeEach(async () => {
  verschickt.mockClear()
  world = await createWorld()
  veranstaltungId = world.veranstaltung.id
  admin = await callerFor(world.admin)
  await frageAb(false)
})

describe('Veranstaltung ohne Foto', () => {
  it('lehnt den Upload über den Link aus der E-Mail ab', async () => {
    const { ausschreibung, anmeldung } = world.eigene
    const zugang = { unterveranstaltungId: ausschreibung.id, anmeldungId: anmeldung.id, accessToken: anmeldung.accessToken! }
    const oeffentlich = await callerFor()
    const fehler = { code: 'BAD_REQUEST', message: 'Für diese Veranstaltung brauchst du kein Foto.' }
    await expect(
      oeffentlich.file.anmeldungPublicFotoUpload({ ...zugang, mimetype: 'image/png', size: 10 })
    ).rejects.toMatchObject(fehler)
    await expect(oeffentlich.anmeldung.anmeldungFotoUpload({ ...zugang, fileId: crypto.randomUUID() })).rejects.toMatchObject(fehler)
    expect((await oeffentlich.anmeldung.accessTokenValidate(zugang))?.unterveranstaltung.veranstaltung.fotoAbfragen).toBe(false)
  })

  it('zeigt kein Foto und kommt beim Einschalten mit den alten Fotos zurück', async () => {
    const { teilnehmer, anmeldung } = world.eigene
    await prisma.anmeldung.update({ where: { id: anmeldung.id }, data: { status: 'BESTAETIGT' } })
    const familie = await callerFor(teilnehmer)
    const stand = async () => ({
      ticket: (await familie.anmeldung.tickets()).tickets[0]!.person.photoId,
      anwesenheit: (await admin.anwesenheit.list({ veranstaltungId })).find(({ id }) => id === anmeldung.id)!.person.photoId,
      fehlen: (await admin.veranstaltung.uebersicht({ veranstaltungId })).plaetze.fotosFehlen,
    })
    expect(await stand()).toEqual({ ticket: null, anwesenheit: null, fehlen: null })
    await frageAb(true)
    const { photoId } = anmeldung.person
    expect(await stand()).toEqual({ ticket: photoId, anwesenheit: photoId, fehlen: 0 })
    expect(verschickt).not.toHaveBeenCalled()
  })

  it('fragt im Profil nur nach einem Foto, wenn eine aktuelle Anmeldung es verlangt', async () => {
    await prisma.person.update({ where: { id: world.eigene.anmeldung.personId }, data: { verwaltetVonId: world.eigene.teilnehmer.id } })
    const familie = await callerFor(world.eigene.teilnehmer)
    const gefragt = async () =>
      (await familie.person.eigeneList()).find(({ id }) => id === world.eigene.anmeldung.personId)?.fotoGefragt
    expect(await gefragt()).toBe(false)
    await frageAb(true)
    expect(await gefragt()).toBe(true)
    await prisma.veranstaltung.update({ where: { id: veranstaltungId }, data: { ende: new Date(Date.now() - 2 * day) } })
    expect(await gefragt()).toBe(false)
  })

  it('lässt Archiv und Spalte in den Exporten weg', async () => {
    await prisma.anmeldung.updateMany({ where: { unterveranstaltung: { veranstaltungId } }, data: { status: 'BESTAETIGT' } })
    const lade = (pfad: string, mehr: Record<string, string> = {}) =>
      exportRouter.request(`${pfad}?${new URLSearchParams({ jwt: tokenFor(world.admin), veranstaltungId, ...mehr }).toString()}`)
    const spalten = async () => {
      const mappe = XLSX.read(await (await lade('/sheet/teilnehmendenliste')).arrayBuffer())
      return Object.keys(XLSX.utils.sheet_to_json<object>(mappe.Sheets[mappe.SheetNames[0]!]!)[0]!)
    }
    for (const mode of ['group', 'flat']) expect((await lade('/archive/photos', { mode })).status).toBe(404)
    expect(await spalten()).not.toContain('Foto ID')
    await frageAb(true)
    expect(await spalten()).toContain('Foto ID')
  })
})

describe('E-Mails ohne Foto', () => {
  it('erinnern weder zum Termin noch von Hand', async () => {
    await ohneFoto()
    const anmeldungId = world.eigene.anmeldung.id
    // Ein eigener Tag, damit die Anmeldungen der anderen Tests nicht dazukommen
    const meldeschluss = new Date(Date.now() + 40 * day)
    await prisma.unterveranstaltung.update({ where: { id: world.eigene.ausschreibung.id }, data: { meldeschluss } })
    const termin = new Date(Date.now() + 33 * day)
    await erinnereAnFotos(termin)
    expect(await admin.anmeldung.fotoErinnerung({ anmeldungId })).toEqual({ verschickt: 0, ausgelassen: 0 })
    expect(await sendeZurAnmeldung('FOTO_FEHLT', anmeldungId, { trotzdem: true })).toBe(false)
    expect(verschickt).not.toHaveBeenCalled()

    // Der Termin gilt nach dem Einschalten noch
    await frageAb(true)
    await erinnereAnFotos(termin)
    expect(verschickt).toHaveBeenCalledTimes(1)
  })

  it('nennen das Foto auch in eigenen Texten nicht', async () => {
    await ohneFoto()
    const { id } = world.eigene.anmeldung
    const eigener = {
      betreff: 'Dabei',
      inhalt: baue.dokument(
        baue.absatz('Hallo {vorname}'),
        {
          type: 'bulletList',
          content: ['Es fehlt das Foto von {fotoFehlt}', 'Packt die Badesachen ein'].map((text) => ({
            type: 'listItem',
            content: [baue.absatz(text)],
          })),
        },
        baue.knopf('Foto hochladen', 'FOTO')
      ),
    }
    const anlaesse = ['ANMELDUNG_EINGEGANGEN', 'ANMELDUNG_BESTAETIGT'] as const
    const pruefe = async (mitFoto: boolean) => {
      for (const anlass of anlaesse) {
        expect(await sendeZurAnmeldung(anlass, id)).toBe(true)
        expect(/Foto/.test(letzteMail()), anlass).toBe(mitFoto)
      }
    }
    await pruefe(false)
    for (const anlass of anlaesse) await admin.email.automatischPatch({ veranstaltungId, anlass, text: eigener })
    await pruefe(false)
    expect(letzteMail()).toContain('Badesachen')
    await frageAb(true)
    await pruefe(true)
  })

  it('lassen „Foto fehlt“ nicht einschalten und wählen niemanden danach aus', async () => {
    await ohneFoto()
    const aktiv = async () =>
      (await admin.email.automatische({ veranstaltungId })).mails.find(({ anlass }) => anlass === 'FOTO_FEHLT')!.aktiv
    const personen = async () => {
      const auswahl = { ...leereAuswahl, status: 'OFFEN' as const, fotoFehlt: true }
      return (await admin.email.empfaenger({ bereich: { veranstaltungId }, auswahl, programmhinweis: false })).personen
    }
    expect([await aktiv(), await personen()]).toEqual([false, 0])
    await expect(admin.email.automatischPatch({ veranstaltungId, anlass: 'FOTO_FEHLT', aktiv: true })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    await frageAb(true)
    expect([await aktiv(), await personen()]).toEqual([true, 1])
  })
})

describe('Einstellung', () => {
  it('kommt aus der Vorlage, solange sie niemand ändert', async () => {
    const ort = await prisma.ort.create({ data: { name: 'Testort' } })
    const lege = async (fotoAbfragen?: boolean, vorlage = true) => {
      const { beginn, ende, meldebeginn, meldeschluss } = world.veranstaltung
      const data = { name: 'Neu', beginn, ende, meldebeginn, meldeschluss, ortId: ort.id, maxTeilnehmende: 1, teilnahmegebuehr: 0, fotoAbfragen }
      const { id } = await admin.veranstaltung.verwaltungCreate({
        data,
        vorlage: vorlage ? { veranstaltungId, feldIds: [] } : undefined,
      })
      return (await admin.veranstaltung.verwaltungGet({ id })).fotoAbfragen
    }
    await frageAb(true)
    expect(await lege()).toBe(true)
    expect(await lege(false)).toBe(false)
    expect(await lege(undefined, false)).toBe(false)
  })

  it('bleibt für Veranstaltungen von vor der Umstellung eingeschaltet', async () => {
    const sql = await readFile(new URL('../../../prisma/migrations/20261231130000_request_photo/migration.sql', import.meta.url), 'utf8')
    const anweisungen = sql.split(';').map((teil) => teil.trim()).filter((teil) => teil !== '')
    // Eine Kopie der Tabelle, damit die anderen Tests ihre Spalte behalten
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('CREATE TEMP TABLE "Alt" ON COMMIT DROP AS SELECT 1 AS "id"')
      for (const anweisung of anweisungen) await tx.$executeRawUnsafe(anweisung.replace(/"Event"/g, '"Alt"'))
      await tx.$executeRawUnsafe('INSERT INTO "Alt" ("id") VALUES (2)')
      const zeilen = await tx.$queryRawUnsafe('SELECT "requestPhoto" FROM "Alt" ORDER BY "id"')
      expect(zeilen).toEqual([{ requestPhoto: true }, { requestPhoto: false }])
    })
  })
})
