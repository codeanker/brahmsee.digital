import { Prisma } from '@prisma/client'

import { dayjs } from '@codeanker/helpers'

import config from '../../config.js'
import { logger } from '../../logger.js'
import prisma from '../../prisma.js'
import logActivity from '../../util/activity.js'
import { fotoErinnerungText } from '../anmeldung/fotoErinnerungText.js'
import { sendeAutomatisch, sendeZurAnmeldung } from './automatisch.js'
import { ansprechpersonen } from './empfaenger.js'
import { vollerName } from './inhalt.js'
import { gebeFrei, versendeRundmail } from './versand.js'

/** Reserviert eine Aufgabe. Nur der erste Aufruf mit diesem Schlüssel bekommt `true`. */
async function merke(schluessel: string) {
  try {
    await prisma.mailmerker.create({ data: { schluessel } })
    return true
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return false
    throw error
  }
}

/** Gibt geplante Rundmails frei und verschickt alles, was wartet */
export async function versendeFaellige(jetzt = new Date()) {
  const faellig = await prisma.rundmail.findMany({
    where: { stand: 'GEPLANT', geplantFuer: { lte: jetzt } },
    select: { id: true },
  })
  for (const { id } of faellig) {
    const ergebnis = await gebeFrei(id)
    if (ergebnis !== 'frei') logger.warn(`Geplante Rundmail ${id} nicht verschickt: ${ergebnis}`)
  }
  const laufende = await prisma.rundmail.findMany({ where: { stand: 'WIRD_GESENDET' }, select: { id: true } })
  for (const { id } of laufende) await versendeRundmail(id)
}

const TAGE_VOR_MELDESCHLUSS = [14, 7]

/** Erinnert 14 und 7 Tage vor dem Meldeschluss an fehlende Fotos, je Anmeldung und Termin einmal */
export async function erinnereAnFotos(jetzt = new Date()) {
  for (const tage of TAGE_VOR_MELDESCHLUSS) {
    const tag = dayjs(jetzt).tz('Europe/Berlin').add(tage, 'days')
    const anmeldungen = await prisma.anmeldung.findMany({
      where: {
        status: { in: ['OFFEN', 'BESTAETIGT'] },
        person: { photoId: null },
        unterveranstaltung: {
          type: 'GLIEDERUNG',
          veranstaltung: { fotoAbfragen: true },
          meldeschluss: { gte: tag.startOf('day').toDate(), lte: tag.endOf('day').toDate() },
        },
      },
      select: { id: true },
    })
    for (const { id } of anmeldungen) {
      if (!(await merke(`foto:${tage}:${id}`))) continue
      if (await sendeZurAnmeldung('FOTO_FEHLT', id)) {
        await logActivity({ type: 'EMAIL', description: fotoErinnerungText, subjectType: 'anmeldung', subjectId: id })
      }
    }
  }
}

/** Nennt den Gliederungen einmal am Tag, wer sich in den letzten 24 Stunden angemeldet hat */
export async function meldeNeueAnmeldungen(jetzt = new Date()) {
  const eingeschaltet = await prisma.automatischeMail.findMany({
    where: { anlass: 'NEUE_ANMELDUNG', aktiv: true, veranstaltung: { ende: { gte: jetzt } } },
    select: { veranstaltungId: true },
  })
  const heute = dayjs(jetzt).tz('Europe/Berlin').format('YYYY-MM-DD')
  for (const { veranstaltungId } of eingeschaltet) {
    if (!(await merke(`neu:${heute}:${veranstaltungId}`))) continue
    const neue = await prisma.anmeldung.findMany({
      where: {
        status: 'OFFEN',
        createdAt: { gte: dayjs(jetzt).subtract(24, 'hours').toDate(), lt: jetzt },
        unterveranstaltung: { veranstaltungId, type: 'GLIEDERUNG' },
      },
      orderBy: { createdAt: 'asc' },
      select: {
        person: { select: { firstname: true, lastname: true } },
        unterveranstaltung: { select: { id: true, gliederungId: true } },
      },
    })
    const gliederungIds = [...new Set(neue.map(({ unterveranstaltung }) => unterveranstaltung.gliederungId))]
    if (gliederungIds.length === 0) continue
    for (const { account, gliederung } of await ansprechpersonen(veranstaltungId, gliederungIds)) {
      const eigene = neue.filter(({ unterveranstaltung }) => unterveranstaltung.gliederungId === gliederung.id)
      await sendeAutomatisch({
        anlass: 'NEUE_ANMELDUNG',
        veranstaltungId,
        an: account.email,
        werte: {
          texte: {
            vorname: account.person.firstname,
            gliederung: gliederung.name,
            anzahl: String(eigene.length),
            namen: vollerName(eigene.map(({ person }) => person)),
          },
          links: { ANMELDUNGEN: `${config.clientUrl}/dashboard` },
          grund: `Du bekommst diese E-Mail, weil du Ansprechperson für ${gliederung.name} bist.`,
        },
      })
    }
  }
}

/** Tägliche E-Mails gehen ab dieser Stunde raus */
const STUNDE = 18

async function laufe() {
  await versendeFaellige()
  if (dayjs().tz('Europe/Berlin').hour() >= STUNDE) {
    await erinnereAnFotos()
    await meldeNeueAnmeldungen()
  }
}

/** Sieht jede halbe Minute nach, ob etwas zu verschicken ist */
export function startePlaner() {
  let beschaeftigt = false
  const timer = setInterval(() => {
    if (beschaeftigt) return
    beschaeftigt = true
    laufe()
      .catch((error: unknown) => logger.error('Der Versand geplanter E-Mails ist fehlgeschlagen', error))
      .finally(() => (beschaeftigt = false))
  }, 30_000)
  timer.unref()
}
