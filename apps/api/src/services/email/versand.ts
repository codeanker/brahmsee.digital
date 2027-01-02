import { randomUUID } from 'node:crypto'
import { setImmediate } from 'node:timers/promises'

import type { Prisma, RundmailEmpfaenger } from '@prisma/client'

import { dayjs } from '@codeanker/helpers'

import { logger } from '../../logger.js'
import prisma from '../../prisma.js'
import logActivity from '../../util/activity.js'
import { mailVorschau, versende, ABSENDER, type Mailrahmen } from '../../util/mail.js'
import { hatRechtFuer, leseZugriffe, zugriffSelect, type Actor } from '../../util/zugriff.js'
import { openFileStream } from '../file/helpers/getFileUrl.js'
import { bildAdresse, ladeAussehen, rahmenFuer } from './aussehen.js'
import { ladeEmpfaenger, type Empfaenger, type Empfaengerwerte } from './empfaenger.js'
import { fragtNachVerpflegung, type Auswahl, type MailInhalt } from './inhalt.js'
import { auswahlSchema, inhaltSchema } from './inhaltSchema.js'
import { inhaltMjml, inhaltText, setzeEin, type Mailwerte } from './rendern.js'
import { fotoLink, kontoLinks, mailVeranstaltungSelect, veranstaltungTexte, type MailVeranstaltung } from './werte.js'

export type Nachricht = {
  betreff: string
  vorschautext: string
  inhalt: MailInhalt
  titelbild: string
}

export type Absender = {
  veranstaltung: MailVeranstaltung
  gliederung: { id: string; name: string } | null
  /** Vorname der Person, die für eine Gliederung schreibt */
  schreibt: string
}

/** Der Name im Postfach der Empfangenden */
export const absenderName = (gliederung: { name: string } | null, fussName: string) => gliederung?.name ?? fussName

/** Baut die E-Mail für eine Adresse */
export async function baueRundmail(
  nachricht: Nachricht,
  { veranstaltung, gliederung, schreibt }: Absender,
  aussehen: Awaited<ReturnType<typeof ladeAussehen>>,
  { werte, anmeldungIds }: Pick<Empfaenger, 'werte' | 'anmeldungIds'>,
  links: Mailwerte['links'] = {}
) {
  const { tickets, grund, ...texte } = werte
  const alle: Mailwerte = {
    texte: { ...veranstaltungTexte(veranstaltung), ...texte },
    links: { ...kontoLinks(anmeldungIds, veranstaltung), ...links },
    tickets,
  }
  const betreff = setzeEin(nachricht.betreff, alle)
  const rahmen: Mailrahmen = rahmenFuer(aussehen, {
    veranstaltung: veranstaltung.name,
    titelbild: nachricht.titelbild,
    grund,
    vorschautext: setzeEin(nachricht.vorschautext, alle),
    gliederung: gliederung ? { name: gliederung.name, schreibt } : undefined,
  })
  const html = await mailVorschau(
    'rundmail',
    {
      inhalt: inhaltMjml(nachricht.inhalt, alle, aussehen.farbe, bildAdresse),
      subject: betreff,
      name: werte.vorname,
      veranstaltung: veranstaltung.name,
      hostname: veranstaltung.hostname?.hostname ?? 'brahmsee.digital',
    },
    rahmen
  )
  if (html === null) throw new Error('Die E-Mail lässt sich nicht darstellen.')
  return { betreff, html, text: inhaltText(nachricht.inhalt, alle) }
}

const rundmailSelect = {
  id: true,
  stand: true,
  betreff: true,
  vorschautext: true,
  inhalt: true,
  auswahl: true,
  titelbild: true,
  programmhinweis: true,
  antwortAn: true,
  gliederung: { select: { id: true, name: true } },
  createdBy: { select: { person: { select: { firstname: true } } } },
  gesendetVon: { select: { id: true, status: true, ...zugriffSelect } },
  veranstaltung: { select: mailVeranstaltungSelect },
  anhaenge: { orderBy: { fileId: 'asc' }, select: { file: true } },
} satisfies Prisma.RundmailSelect

export type VersandRundmail = Prisma.RundmailGetPayload<{ select: typeof rundmailSelect }>

export const absenderVon = ({ veranstaltung, gliederung, createdBy }: Pick<VersandRundmail, 'veranstaltung' | 'gliederung' | 'createdBy'>): Absender => ({
  veranstaltung,
  gliederung,
  schreibt: createdBy?.person.firstname ?? '',
})

export async function ladeAnhaenge(anhaenge: VersandRundmail['anhaenge']) {
  return Promise.all(
    anhaenge.map(async ({ file }) => {
      const teile: Buffer[] = []
      for await (const teil of await openFileStream(file)) teile.push(Buffer.from(teil as Uint8Array))
      return {
        content: Buffer.concat(teile).toString('base64'),
        filename: file.filename ?? 'Anhang',
        type: file.mimetype ?? 'application/octet-stream',
      }
    })
  )
}

const ziel = ({ veranstaltung, gliederung }: Pick<VersandRundmail, 'veranstaltung' | 'gliederung'>) =>
  gliederung ? { gliederungId: gliederung.id } : { veranstaltungId: veranstaltung.id }

/** Wer nach der Verpflegung auswählt, erfährt damit etwas über die Gesundheit der Personen */
export const darfAuswaehlen = (
  actor: Actor,
  auswahl: Auswahl,
  wo: { veranstaltungId: string } | { gliederungId: string }
) =>
  !fragtNachVerpflegung(auswahl) ||
  hatRechtFuer(actor, 'gesundheit.ansehen', wo) ||
  hatRechtFuer(actor, 'verpflegung.ansehen', wo)

/** Zwischen Planen und Senden kann jemand die Rolle verloren haben */
function darfNochSenden(rundmail: VersandRundmail, auswahl: Auswahl) {
  const { gesendetVon } = rundmail
  if (gesendetVon?.status !== 'AKTIV') return false
  const actor: Actor = { accountId: gesendetVon.id, account: gesendetVon, zugriffe: leseZugriffe(gesendetVon) }
  return hatRechtFuer(actor, 'emails.senden', ziel(rundmail)) && darfAuswaehlen(actor, auswahl, ziel(rundmail))
}

/**
 * Legt die Adressen fest und gibt die Rundmail zum Versand frei. Ein zweiter Aufruf ändert nichts mehr, auch wenn beide
 * gleichzeitig laufen.
 */
export async function gebeFrei(rundmailId: string): Promise<'frei' | 'verboten' | 'leer' | 'vergeben'> {
  const rundmail = await prisma.rundmail.findUniqueOrThrow({ where: { id: rundmailId }, select: rundmailSelect })
  const auswahl = auswahlSchema.parse(rundmail.auswahl)
  const offen: Prisma.RundmailWhereInput = { id: rundmailId, stand: { in: ['ENTWURF', 'GEPLANT'] } }
  const zurueck = () =>
    prisma.rundmail.updateMany({ where: { ...offen, stand: 'GEPLANT' }, data: { stand: 'ENTWURF', geplantFuer: null } })

  if (!darfNochSenden(rundmail, auswahl)) {
    await zurueck()
    return 'verboten'
  }
  const { empfaenger } = await ladeEmpfaenger(rundmail.veranstaltung, rundmail.gliederung, auswahl, rundmail.programmhinweis)
  if (empfaenger.length === 0) {
    await zurueck()
    return 'leer'
  }
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.rundmail.updateMany({ where: offen, data: { stand: 'WIRD_GESENDET', gesendetAm: new Date() } })
    if (count === 0) return 'vergeben'
    await tx.rundmailEmpfaenger.createMany({ data: empfaenger.map((eintrag) => ({ ...eintrag, rundmailId })) })
    return 'frei'
  })
}

/** Meldung des Versanddiensts in einem Satz, der beim Korrigieren hilft */
export function fehlertext(meldung: string) {
  if (/5\.1\.[123]|does not exist|no such user|unknown user|user unknown|domain not found|nxdomain|unable to get mx/i.test(meldung)) {
    return 'Adresse gibt es nicht'
  }
  if (/[45]\.2\.2|mailbox (is )?full|over quota|quota exceeded/i.test(meldung)) return 'Postfach voll'
  if (/invalid|does not contain a valid address/i.test(meldung)) return 'Adresse unvollständig'
  return 'Vom Mailanbieter abgelehnt'
}

const STAND_UNTERBROCHEN = 'Der Versand wurde unterbrochen. Ob die E-Mail ankam, ist nicht bekannt.'

async function sendeAn(
  empfaenger: RundmailEmpfaenger,
  rundmail: VersandRundmail,
  gemeinsam: {
    aussehen: Awaited<ReturnType<typeof ladeAussehen>>
    inhalt: MailInhalt
    attachments: Awaited<ReturnType<typeof ladeAnhaenge>>
  }
) {
  // Wer den Eintrag übernimmt, sendet. So geht nichts doppelt raus, auch wenn zwei Server laufen.
  const { count } = await prisma.rundmailEmpfaenger.updateMany({
    where: { id: empfaenger.id, stand: 'WARTET' },
    data: { stand: 'IN_ARBEIT', standSeit: new Date(), grund: null },
  })
  if (count === 0) return

  const { aussehen, inhalt, attachments } = gemeinsam
  try {
    const links = await fotoLinks(empfaenger.anmeldungIds)
    const werte = empfaenger.werte as unknown as Empfaengerwerte
    const mail = await baueRundmail(
      { ...rundmail, inhalt },
      absenderVon(rundmail),
      aussehen,
      { werte, anmeldungIds: empfaenger.anmeldungIds },
      links
    )
    await versende({
      from: { email: ABSENDER, name: absenderName(rundmail.gliederung, aussehen.fussName) },
      to: [empfaenger.email],
      replyTo: rundmail.antwortAn ?? undefined,
      subject: mail.betreff,
      html: mail.html,
      text: mail.text,
      attachments,
      categories: ['rundmail'],
      customArgs: { empfaengerId: empfaenger.id },
    })
    // Die Meldung zur Zustellung kann schneller sein als die Antwort auf den Versand
    await prisma.rundmailEmpfaenger.updateMany({
      where: { id: empfaenger.id, stand: 'IN_ARBEIT' },
      data: { stand: 'GESENDET', standSeit: new Date() },
    })
  } catch (error) {
    const meldung = error instanceof Error ? error.message : 'unbekannt'
    logger.error(`Rundmail ${rundmail.id} an ${empfaenger.id} nicht verschickt: ${meldung}`)
    await prisma.rundmailEmpfaenger.updateMany({
      where: { id: empfaenger.id, stand: 'IN_ARBEIT' },
      data: { stand: 'FEHLGESCHLAGEN', standSeit: new Date(), grund: fehlertext(meldung) },
    })
  }
}

/** Direkt zum Hochladen führt der Knopf nur, wenn genau ein Foto fehlt. Sonst öffnet er die Tickets. */
async function fotoLinks(anmeldungIds: string[]): Promise<Mailwerte['links']> {
  const ohneFoto = await prisma.anmeldung.findMany({
    where: {
      id: { in: anmeldungIds },
      person: { photoId: null },
      unterveranstaltung: { veranstaltung: { fotoAbfragen: true } },
    },
    select: { id: true, accessToken: true, unterveranstaltungId: true },
  })
  const [anmeldung] = ohneFoto
  if (ohneFoto.length !== 1 || !anmeldung) return {}
  let { accessToken } = anmeldung
  if (accessToken === null) {
    accessToken = randomUUID()
    await prisma.anmeldung.update({ where: { id: anmeldung.id }, data: { accessToken } })
  }
  return { FOTO: fotoLink(anmeldung.unterveranstaltungId, anmeldung.id, accessToken) }
}

const laufend = new Set<string>()

/** Verschickt alles, was noch wartet. Nach einem Neustart macht der nächste Aufruf dort weiter. */
export async function versendeRundmail(rundmailId: string) {
  if (laufend.has(rundmailId)) return
  laufend.add(rundmailId)
  try {
    await prisma.rundmailEmpfaenger.updateMany({
      where: { rundmailId, stand: 'IN_ARBEIT', standSeit: { lt: dayjs().subtract(10, 'minutes').toDate() } },
      data: { stand: 'FEHLGESCHLAGEN', standSeit: new Date(), grund: STAND_UNTERBROCHEN },
    })
    const rundmail = await prisma.rundmail.findUniqueOrThrow({ where: { id: rundmailId }, select: rundmailSelect })
    if (rundmail.stand !== 'WIRD_GESENDET') return
    const gemeinsam = {
      aussehen: await ladeAussehen(rundmail.veranstaltung.id),
      inhalt: inhaltSchema.parse(rundmail.inhalt),
      attachments: await ladeAnhaenge(rundmail.anhaenge),
    }
    const wartende = await prisma.rundmailEmpfaenger.findMany({ where: { rundmailId, stand: 'WARTET' }, orderBy: { id: 'asc' } })
    for (let i = 0; i < wartende.length; i += 5) {
      await Promise.all(wartende.slice(i, i + 5).map((empfaenger) => sendeAn(empfaenger, rundmail, gemeinsam)))
      // Das Rendern rechnet am Stück, dazwischen kommen andere Anfragen dran
      await setImmediate()
    }
    const { count } = await prisma.rundmail.updateMany({
      where: { id: rundmailId, stand: 'WIRD_GESENDET', empfaenger: { none: { stand: { in: ['WARTET', 'IN_ARBEIT'] } } } },
      data: { stand: 'GESENDET' },
    })
    if (count > 0) await notiereVersand(rundmail)
  } finally {
    laufend.delete(rundmailId)
  }
}

/** Trägt die E-Mail im Verlauf der Anmeldungen ein, je Rundmail und Anmeldung einmal */
async function notiereVersand({ id, betreff, gesendetVon, veranstaltung }: VersandRundmail) {
  const empfaenger = await prisma.rundmailEmpfaenger.findMany({
    where: { rundmailId: id, stand: { in: ['GESENDET', 'ZUGESTELLT'] } },
    select: { anmeldungIds: true },
  })
  const schon = await prisma.activity.findMany({
    where: { type: 'EMAIL', subjectType: 'anmeldung', metadata: { path: ['rundmailId'], equals: id } },
    select: { subjectId: true },
  })
  const bekannt = new Set(schon.map(({ subjectId }) => subjectId))
  await prisma.activity.createMany({
    data: empfaenger
      .flatMap(({ anmeldungIds }) => anmeldungIds)
      .filter((anmeldungId) => !bekannt.has(anmeldungId))
      .map((subjectId) => ({
        type: 'EMAIL' as const,
        description: `E-Mail „${betreff}“ verschickt`,
        subjectType: 'anmeldung',
        subjectId,
        causerId: gesendetVon?.id,
        metadata: { rundmailId: id },
      })),
  })
  await logActivity({
    type: 'EMAIL',
    description: `E-Mail „${betreff}“ an ${empfaenger.length} Adressen verschickt`,
    subjectType: 'veranstaltung',
    subjectId: veranstaltung.id,
    causerId: gesendetVon?.id,
    metadata: { rundmailId: id },
  })
}
