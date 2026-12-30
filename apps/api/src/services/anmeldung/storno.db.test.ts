import { beforeEach, describe, expect, it, vi } from 'vitest'

import { dayjs } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { callerFor, createWorld, type World } from '../../test/fixtures.js'
import { sendMail } from '../../util/mail.js'
import { heute } from '../../util/zugriff.js'
import { ERSATZPERSON } from './abmeldung.js'

vi.mock('../../util/mail.js', () => ({ sendMail: vi.fn() }))

type Caller = Awaited<ReturnType<typeof callerFor>>

let world: World
let admin: Caller
let leitung: Caller
let anmeldungId: string

const vorTagen = (tage: number) => dayjs(heute()).subtract(tage, 'day').toDate()
const abmeldung = { abgemeldetAm: heute(), grund: 'Krankheit' as const, storno: null, begruendung: '' }
const lade = () => prisma.anmeldung.findUniqueOrThrow({ where: { id: anmeldungId } })

beforeEach(async () => {
  world = await createWorld()
  admin = await callerFor(world.admin)
  leitung = await callerFor(world.eigene.leitung)
  anmeldungId = world.eigene.anmeldung.id
  await Promise.all([
    prisma.unterveranstaltung.update({ where: { id: world.eigene.ausschreibung.id }, data: { teilnahmegebuehr: 6500 } }),
    prisma.veranstaltung.update({
      where: { id: world.veranstaltung.id },
      // Zwölf Tage vor Beginn gilt die Stufe ab acht Tagen
      data: { beginn: vorTagen(-12), ende: vorTagen(-15), stornoNachBeginn: 100, stornoStufen: { create: [{ tage: 8, wert: 50 }, { tage: 15, wert: 10 }] } },
    }),
    prisma.anmeldung.update({ where: { id: anmeldungId }, data: { status: 'BESTAETIGT', createdAt: vorTagen(10) } }),
  ])
  vi.mocked(sendMail).mockClear()
})

describe('Abmelden mit Storno', () => {
  it('rechnet nach Regel und schickt eine E-Mail', async () => {
    await leitung.anmeldung.verwaltungStorno({ anmeldungId, abmeldung })
    expect(await lade()).toMatchObject({ status: 'STORNIERT', abgemeldetAm: heute(), abmeldegrund: 'Krankheit', stornoAbweichend: null })
    const { abrechnung } = await leitung.anmeldung.detail({ anmeldungId, scope: { type: 'unterveranstaltung', unterveranstaltungId: world.eigene.ausschreibung.id } })
    expect(abrechnung).toMatchObject({ anspruch: { beitrag: 0, storno: 3250, tage: 12 }, offen: 3250, lauf: null })
    await leitung.anmeldung.verwaltungStorno({ anmeldungId, abmeldung })
    expect(sendMail).toHaveBeenCalledTimes(1)
  })

  it('ohne Bestätigung fällt nichts an', async () => {
    await prisma.anmeldung.update({ where: { id: anmeldungId }, data: { status: 'OFFEN' } })
    await leitung.anmeldung.verwaltungStorno({ anmeldungId, abmeldung })
    expect(await lade()).toMatchObject({ status: 'STORNIERT', abgemeldetAm: null })
  })

  it('das Datum steht auch bei einer Abmeldung über das Ticket', async () => {
    const teilnehmer = await callerFor(world.eigene.teilnehmer)
    await teilnehmer.anmeldung.teilnehmerStorno({ anmeldungId })
    expect(await lade()).toMatchObject({ status: 'STORNIERT', abgemeldetAm: heute() })
  })

  it('eigene Beträge und frühere Tage gehen nur mit einem Recht für die ganze Veranstaltung', async () => {
    for (const abweichung of [{ storno: 0, begruendung: 'Attest' }, { abgemeldetAm: vorTagen(5) }]) {
      const input = { anmeldungId, abmeldung: { ...abmeldung, ...abweichung } }
      await expect(leitung.anmeldung.verwaltungStorno(input)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
    expect((await lade()).status).toBe('BESTAETIGT')

    await leitung.anmeldung.verwaltungStorno({ anmeldungId, abmeldung })
    await expect(leitung.anmeldung.abmeldungPatch({ anmeldungId, abmeldung })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await admin.anmeldung.abmeldungPatch({ anmeldungId, abmeldung: { ...abmeldung, abgemeldetAm: vorTagen(3), storno: 2000, begruendung: 'Attest' } })
    expect(await lade()).toMatchObject({ abgemeldetAm: vorTagen(3), stornoAbweichend: 2000, abweichungBegruendung: 'Attest' })
  })

  it('verlangt eine Begründung, außer eine Ersatzperson rückt nach', async () => {
    await expect(
      admin.anmeldung.verwaltungStorno({ anmeldungId, abmeldung: { ...abmeldung, storno: 0 } })
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await admin.anmeldung.verwaltungStorno({ anmeldungId, abmeldung: { ...abmeldung, grund: ERSATZPERSON, storno: 0 } })
    expect(await lade()).toMatchObject({ stornoAbweichend: 0, abweichungBegruendung: ERSATZPERSON })
  })

  it('nimmt keinen Tag in der Zukunft und keinen vor der Anmeldung', async () => {
    for (const abgemeldetAm of [vorTagen(-1), vorTagen(11)]) {
      await expect(
        admin.anmeldung.verwaltungStorno({ anmeldungId, abmeldung: { ...abmeldung, abgemeldetAm } })
      ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    }
  })

  it('eine Zusage lässt sich nicht ablehnen, auch nicht nach der Abmeldung', async () => {
    await expect(leitung.anmeldung.verwaltungAblehnen({ anmeldungId })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await leitung.anmeldung.verwaltungStorno({ anmeldungId, abmeldung })
    await expect(leitung.anmeldung.verwaltungAblehnen({ anmeldungId })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })

  it('wer wieder bestätigt wird, zahlt den Beitrag und kein Storno', async () => {
    await admin.anmeldung.verwaltungStorno({ anmeldungId, abmeldung: { ...abmeldung, storno: 100, begruendung: 'Kulanz' } })
    await leitung.anmeldung.verwaltungAnnehmen({ anmeldungId })
    expect(await lade()).toMatchObject({ status: 'BESTAETIGT', abgemeldetAm: null, abmeldegrund: null, stornoAbweichend: null, abweichungBegruendung: null })
  })
})
