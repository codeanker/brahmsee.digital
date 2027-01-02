import { Prisma, RundmailStand } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { formatBytes } from '@codeanker/helpers'

import { logger } from '../../logger.js'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'
import { requireManagedAnmeldung, requireOwnNewFiles } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { sichtbareAngaben } from '../../util/angaben.js'
import { ABSENDER, versende } from '../../util/mail.js'
import { hatRechtFuer, type Actor } from '../../util/zugriff.js'
import { personName } from '../finanzen/laden.js'
import { ladeAussehen } from './aussehen.js'
import { bereichSchema, requireBereich, requireRundmail, zielVon } from './bereich.js'
import { ladeEmpfaenger, werteFuer, type Empfaenger, type Empfaengerwerte } from './empfaenger.js'
import { auswahlText, type Auswahl } from './inhalt.js'
import { auswahlSchema, inhaltSchema, titelbildSchema } from './inhaltSchema.js'
import { absenderName, baueRundmail, darfAuswaehlen, gebeFrei, ladeAnhaenge, versendeRundmail, type Absender } from './versand.js'
import { ladeMailVeranstaltung, mailAnmeldungSelect, type MailVeranstaltung } from './werte.js'

const LANDESVERBAND = 'landesverband'

export const nachrichtSchema = z.strictObject({
  betreff: z.string().trim().max(200),
  vorschautext: z.string().trim().max(300),
  inhalt: inhaltSchema,
  titelbild: titelbildSchema,
})

const datenSchema = nachrichtSchema.extend({
  auswahl: auswahlSchema,
  antwortAn: z.string().trim().email().nullable(),
  programmhinweis: z.boolean(),
  anhangIds: z.array(z.string().uuid()).max(10),
})

const falsch = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message })

function requireAuswahl(actor: Actor, auswahl: Auswahl, wo: { veranstaltungId: string; gliederungId: string | null }) {
  if (!darfAuswaehlen(actor, auswahl, zielVon(wo))) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Für die Auswahl nach Verpflegung fehlt dir das Recht.' })
  }
}

type Stand = 'ENTWURF' | 'GEPLANT' | 'WIRD_GESENDET' | 'GESENDET' | 'ZUGESTELLT' | 'FEHLER'

/** Wie viele Adressen welchen Stand haben, und was das für die ganze E-Mail heißt */
async function ladeZustellung(rundmails: { id: string; stand: RundmailStand }[]) {
  const gruppen = await prisma.rundmailEmpfaenger.groupBy({
    by: ['rundmailId', 'stand'],
    where: { rundmailId: { in: rundmails.map(({ id }) => id) } },
    _count: { _all: true },
  })
  return new Map(
    rundmails.map(({ id, stand }) => {
      const zahl = (gesucht: string) =>
        gruppen.find((gruppe) => gruppe.rundmailId === id && gruppe.stand === gesucht)?._count._all ?? 0
      const adressen = gruppen.filter(({ rundmailId }) => rundmailId === id).reduce((summe, { _count }) => summe + _count._all, 0)
      const [fehler, zugestellt, gesendet] = [zahl('FEHLGESCHLAGEN'), zahl('ZUGESTELLT'), zahl('GESENDET')]
      const ergebnis: Stand =
        stand !== 'GESENDET' ? stand : fehler > 0 ? 'FEHLER' : zugestellt === adressen ? 'ZUGESTELLT' : 'GESENDET'
      return [id, { adressen, fehler, zugestellt, gesendet, stand: ergebnis }]
    })
  )
}

const gliederungNamen = (ids: string[]) =>
  prisma.gliederung.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })

export const emailTableProcedure = defineProtectedQueryProcedure({
  key: 'table',
  recht: 'emails.ansehen',
  inputSchema: defineTableInput({
    filter: {
      bereich: bereichSchema,
      search: z.string(),
      stand: z.array(z.enum(['ENTWURF', 'GEPLANT', 'GESENDET', 'FEHLER'])),
      gruppe: z.array(z.enum(['TEILNEHMENDE', 'CREW', 'GLIEDERUNGEN'])),
      absender: z.array(z.string()),
    },
    orderBy: ['betreff', 'gesendetAm'],
  }),
  async handler({ ctx, input: { filter, pagination, orderBy } }) {
    if (!filter?.bereich) throw falsch('Es fehlt die Veranstaltung.')
    const { veranstaltungId, gliederung } = await requireBereich(ctx, 'emails.ansehen', filter.bereich)
    const mitFehler = { empfaenger: { some: { stand: 'FEHLGESCHLAGEN' as const } } }
    const staende: Record<string, Prisma.RundmailWhereInput> = {
      ENTWURF: { stand: 'ENTWURF' },
      GEPLANT: { stand: 'GEPLANT' },
      GESENDET: { stand: { in: ['WIRD_GESENDET', 'GESENDET'] }, NOT: mitFehler },
      FEHLER: { stand: 'GESENDET', ...mitFehler },
    }
    const absender = filter.absender ?? []
    const where: Prisma.RundmailWhereInput = {
      veranstaltungId,
      ...(gliederung && { gliederungId: gliederung.id }),
      betreff: { contains: filter.search?.trim() ?? '', mode: 'insensitive' },
      AND: [
        filter.stand?.length ? { OR: filter.stand.map((stand) => staende[stand]!) } : {},
        filter.gruppe?.length
          ? { OR: filter.gruppe.map((gruppe) => ({ auswahl: { path: ['gruppe'], equals: gruppe } })) }
          : {},
        absender.length
          ? { OR: [{ gliederungId: { in: absender } }, ...(absender.includes(LANDESVERBAND) ? [{ gliederungId: null }] : [])] }
          : {},
      ],
    }
    const total = await prisma.rundmail.count({ where })
    const seiten = calculatePagination(total, pagination)
    const rundmails = await prisma.rundmail.findMany({
      where,
      // Entwürfe und Geplantes stehen vorn, danach die neuesten
      orderBy: orderBy?.length ? orderBy : [{ gesendetAm: { sort: 'desc', nulls: 'first' } }, { geplantFuer: 'asc' }, { id: 'desc' }],
      skip: seiten.pageIndex * seiten.pageSize,
      take: seiten.pageSize,
      select: {
        id: true,
        stand: true,
        betreff: true,
        auswahl: true,
        programmhinweis: true,
        geplantFuer: true,
        gesendetAm: true,
        gliederung: { select: { id: true, name: true } },
        createdBy: { select: { person: { select: { firstname: true, lastname: true } } } },
      },
    })
    const [zustellung, veranstaltung, { fussName }] = await Promise.all([
      ladeZustellung(rundmails),
      ladeMailVeranstaltung(veranstaltungId),
      ladeAussehen(veranstaltungId),
    ])
    const auswahlen = rundmails.map((rundmail) => auswahlSchema.parse(rundmail.auswahl))
    const namen = await gliederungNamen(auswahlen.flatMap(({ gliederungIds }) => gliederungIds))
    const data = await Promise.all(
      rundmails.map(async ({ createdBy, programmhinweis, ...rundmail }, index) => {
        const auswahl = auswahlen[index]!
        const { adressen, ...versand } = zustellung.get(rundmail.id)!
        const offen = rundmail.stand === 'ENTWURF' || rundmail.stand === 'GEPLANT'
        return {
          id: rundmail.id,
          betreff: rundmail.betreff,
          an: auswahlText(auswahl, namen),
          gliederungId: rundmail.gliederung?.id ?? null,
          absender: absenderName(rundmail.gliederung, fussName),
          geschriebenVon: createdBy ? personName(createdBy.person) : null,
          am: rundmail.gesendetAm ?? rundmail.geplantFuer,
          adressen: offen
            ? (await ladeEmpfaenger(veranstaltung, rundmail.gliederung, auswahl, programmhinweis)).empfaenger.length
            : adressen,
          ...versand,
        }
      })
    )
    return defineQueryResponse({ data, total, pagination: seiten })
  },
})

/** Was der Landesverband an Personen aus der eigenen Ausschreibung geschrieben hat, damit niemand doppelt schreibt */
export const emailVomLandesverbandProcedure = defineProtectedQueryProcedure({
  key: 'vomLandesverband',
  recht: 'emails.ansehen',
  inputSchema: z.strictObject({ unterveranstaltungId: z.string().uuid() }),
  async handler({ ctx, input }) {
    const { veranstaltungId, gliederung } = await requireBereich(ctx, 'emails.ansehen', input)
    if (!gliederung) return []
    return prisma.rundmail.findMany({
      where: {
        veranstaltungId,
        gliederungId: null,
        stand: 'GESENDET',
        empfaenger: { some: { gliederungIds: { has: gliederung.id }, stand: { not: 'FEHLGESCHLAGEN' } } },
      },
      orderBy: { gesendetAm: 'desc' },
      select: { id: true, betreff: true, gesendetAm: true },
    })
  },
})

/** Eine E-Mail des Landesverbands zum Nachlesen, mit den Angaben einer Person der eigenen Gliederung */
export const emailVomLandesverbandGetProcedure = defineProtectedQueryProcedure({
  key: 'vomLandesverbandGet',
  recht: 'emails.ansehen',
  inputSchema: z.strictObject({ unterveranstaltungId: z.string().uuid(), id: z.string().uuid() }),
  async handler({ ctx, input: { unterveranstaltungId, id } }) {
    const { veranstaltungId, gliederung } = await requireBereich(ctx, 'emails.ansehen', { unterveranstaltungId })
    // Geschwister in verschiedenen Gliederungen teilen sich eine E-Mail. Gezeigt wird eine, die nur Eigene betrifft.
    const empfaenger = await prisma.rundmailEmpfaenger.findFirst({
      where: {
        gliederungIds: { equals: [gliederung!.id] },
        rundmail: { id, veranstaltungId, gliederungId: null, stand: 'GESENDET' },
      },
      orderBy: { id: 'asc' },
      select: { werte: true, anmeldungIds: true, rundmail: true },
    })
    if (empfaenger === null) throw new TRPCError({ code: 'NOT_FOUND' })
    const { rundmail } = empfaenger
    const mail = await baueRundmail(
      { ...rundmail, inhalt: inhaltSchema.parse(rundmail.inhalt) },
      { veranstaltung: await ladeMailVeranstaltung(veranstaltungId), gliederung: null, schreibt: '' },
      await ladeAussehen(veranstaltungId),
      { werte: empfaenger.werte as unknown as Empfaengerwerte, anmeldungIds: empfaenger.anmeldungIds }
    )
    return { betreff: mail.betreff, html: mail.html, gesendetAm: rundmail.gesendetAm }
  },
})

/** Was die Seite zum Schreiben wissen muss */
export const emailOptionenProcedure = defineProtectedQueryProcedure({
  key: 'optionen',
  recht: 'emails.ansehen',
  inputSchema: z.strictObject({ bereich: bereichSchema }),
  async handler({ ctx, input: { bereich } }) {
    const { veranstaltungId, gliederung } = await requireBereich(ctx, 'emails.ansehen', bereich)
    const ziel = zielVon({ veranstaltungId, gliederungId: gliederung?.id ?? null })
    const [{ fotoAbfragen }, gliederungen, aussehen, { email }] = await Promise.all([
      ladeMailVeranstaltung(veranstaltungId),
      gliederung
        ? []
        : prisma.gliederung.findMany({
            where: { unterveranstaltungen: { some: { veranstaltungId, type: 'GLIEDERUNG' } } },
            orderBy: { name: 'asc' },
            select: { id: true, name: true },
          }),
      ladeAussehen(veranstaltungId),
      prisma.account.findUniqueOrThrow({ where: { id: ctx.accountId }, select: { email: true } }),
    ])
    return {
      fotoAbfragen,
      gliederung,
      gliederungen,
      absender: absenderName(gliederung, aussehen.fussName),
      eigeneEmail: email,
      titelbildErlaubt: gliederung === null || aussehen.gliederungTitelbild,
      darf: {
        schreiben: hatRechtFuer(ctx, 'emails.bearbeiten', ziel),
        senden: hatRechtFuer(ctx, 'emails.senden', ziel),
        verpflegung: hatRechtFuer(ctx, 'gesundheit.ansehen', ziel) || hatRechtFuer(ctx, 'verpflegung.ansehen', ziel),
        adressen: hatRechtFuer(ctx, 'exporte.adressen', ziel),
        anmeldungen: hatRechtFuer(ctx, 'anmeldungen.bearbeiten', ziel),
      },
    }
  },
})

export const emailGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  recht: 'emails.ansehen',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input }) {
    const { id, stand, veranstaltungId } = await requireRundmail(ctx, 'emails.ansehen', input.id)
    const { anhaenge, createdBy, gesendetVon, ...rundmail } = await prisma.rundmail.findUniqueOrThrow({
      where: { id },
      select: {
        betreff: true,
        vorschautext: true,
        inhalt: true,
        auswahl: true,
        titelbild: true,
        programmhinweis: true,
        antwortAn: true,
        geplantFuer: true,
        gesendetAm: true,
        gliederung: { select: { id: true, name: true } },
        createdBy: { select: { person: { select: { firstname: true, lastname: true } } } },
        gesendetVon: { select: { person: { select: { firstname: true, lastname: true } } } },
        anhaenge: { orderBy: { fileId: 'asc' }, select: { file: { select: { id: true, filename: true, size: true } } } },
      },
    })
    const [zustellung, aussehen] = await Promise.all([ladeZustellung([{ id, stand }]), ladeAussehen(veranstaltungId)])
    const auswahl = auswahlSchema.parse(rundmail.auswahl)
    return {
      ...rundmail,
      id,
      inhalt: inhaltSchema.parse(rundmail.inhalt),
      auswahl,
      an: auswahlText(auswahl, await gliederungNamen(auswahl.gliederungIds)),
      absender: absenderName(rundmail.gliederung, aussehen.fussName),
      zustellung: zustellung.get(id)!,
      geschriebenVon: createdBy ? personName(createdBy.person) : null,
      gesendetVon: gesendetVon ? personName(gesendetVon.person) : null,
      anhaenge: anhaenge.map(({ file }) => ({
        id: file.id,
        name: file.filename ?? 'Anhang',
        groesse: file.size === null ? '' : formatBytes(file.size),
      })),
    }
  },
})

const HOECHSTENS = 10 * 1024 * 1024

async function pruefeAnhaenge(actor: Actor, rundmailId: string | undefined, anhangIds: string[]) {
  const vorhanden = rundmailId ? await prisma.rundmailAnhang.findMany({ where: { rundmailId }, select: { fileId: true } }) : []
  const neu = anhangIds.filter((fileId) => !vorhanden.some((anhang) => anhang.fileId === fileId))
  if (neu.length > 0) await requireOwnNewFiles(actor.accountId, neu)
  const { _sum } = await prisma.file.aggregate({ where: { id: { in: anhangIds } }, _sum: { size: true } })
  if ((_sum.size ?? 0) > HOECHSTENS) throw falsch('Die Anhänge sind zusammen größer als 10 MB.')
}

/** Speichert einen Entwurf. Geplante E-Mails ändert nur, wer sie auch senden darf. */
export const emailSpeichernProcedure = defineProtectedMutateProcedure({
  key: 'speichern',
  recht: 'emails.bearbeiten',
  inputSchema: z.strictObject({ id: z.string().uuid().optional(), bereich: bereichSchema, daten: datenSchema }),
  async handler({ ctx, input: { id, bereich, daten } }) {
    const { anhangIds, auswahl, inhalt, ...felder } = daten
    const { veranstaltungId, gliederung } = await requireBereich(ctx, 'emails.bearbeiten', bereich)
    const gliederungId = gliederung?.id ?? null
    requireAuswahl(ctx, auswahl, { veranstaltungId, gliederungId })
    const data = {
      ...felder,
      inhalt: inhalt as unknown as Prisma.InputJsonValue,
      auswahl: { ...auswahl } satisfies Prisma.InputJsonValue,
    }
    const anhaenge = anhangIds.map((fileId) => ({ fileId }))

    if (id === undefined) {
      await pruefeAnhaenge(ctx, undefined, anhangIds)
      return prisma.rundmail.create({
        data: { ...data, veranstaltungId, gliederungId, createdById: ctx.accountId, anhaenge: { create: anhaenge } },
        select: { id: true },
      })
    }

    const bisher = await requireRundmail(ctx, 'emails.bearbeiten', id)
    if (bisher.veranstaltungId !== veranstaltungId || bisher.gliederungId !== gliederungId) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }
    if (bisher.stand === 'GEPLANT') await requireRundmail(ctx, 'emails.senden', id)
    await pruefeAnhaenge(ctx, id, anhangIds)
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.rundmail.updateMany({
        where: { id, stand: bisher.stand === 'GEPLANT' ? 'GEPLANT' : 'ENTWURF' },
        // Wer Geplantes ändert, verantwortet den Versand
        data: { ...data, ...(bisher.stand === 'GEPLANT' && { gesendetVonId: ctx.accountId }) },
      })
      if (count === 0) throw falsch('Die E-Mail ist schon unterwegs und lässt sich nicht mehr ändern.')
      await tx.rundmailAnhang.deleteMany({ where: { rundmailId: id, fileId: { notIn: anhangIds } } })
      await tx.rundmailAnhang.createMany({ data: anhaenge.map((anhang) => ({ ...anhang, rundmailId: id })), skipDuplicates: true })
    })
    return { id }
  },
})

export const emailRemoveProcedure = defineProtectedMutateProcedure({
  key: 'entwurfRemove',
  recht: 'emails.bearbeiten',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input }) {
    const { id, stand } = await requireRundmail(ctx, 'emails.bearbeiten', input.id)
    if (stand === 'GEPLANT') await requireRundmail(ctx, 'emails.senden', id)
    const { count } = await prisma.rundmail.deleteMany({ where: { id, stand: { in: ['ENTWURF', 'GEPLANT'] } } })
    if (count === 0) throw falsch('Versendete E-Mails bleiben im Verlauf.')
  },
})

const empfaengerInput = z.strictObject({ bereich: bereichSchema, auswahl: auswahlSchema, programmhinweis: z.boolean() })

/** Wer die E-Mail bekommt, je Adresse eine Zeile */
export const emailEmpfaengerProcedure = defineProtectedQueryProcedure({
  key: 'empfaenger',
  recht: 'emails.bearbeiten',
  inputSchema: empfaengerInput,
  async handler({ ctx, input: { bereich, auswahl, programmhinweis } }) {
    const { veranstaltungId, gliederung } = await requireBereich(ctx, 'emails.bearbeiten', bereich)
    const wo = { veranstaltungId, gliederungId: gliederung?.id ?? null }
    requireAuswahl(ctx, auswahl, wo)
    const veranstaltung = await ladeMailVeranstaltung(veranstaltungId)
    const { empfaenger, ...rest } = await ladeEmpfaenger(veranstaltung, gliederung, auswahl, programmhinweis)
    const { kontakt } = sichtbareAngaben(ctx, { veranstaltungId, gliederungId: wo.gliederungId ?? '' })
    return {
      ...rest,
      liste: empfaenger.map(({ name, email, werte, anmeldungIds }) => ({
        name,
        // Ohne das Recht auf Kontaktdaten steht nur da, wer die E-Mail bekommt
        email: kontakt || auswahl.gruppe === 'GLIEDERUNGEN' ? email : '',
        gliederung: werte.gliederung,
        personen: anmeldungIds.length,
      })),
    }
  },
})

/** Beispiel, solange die Auswahl leer ist */
const beispielFuer = ({ fotoAbfragen }: MailVeranstaltung): Pick<Empfaenger, 'name' | 'werte' | 'anmeldungIds'> => ({
  name: 'Mila Petersen',
  anmeldungIds: [],
  werte: {
    vorname: 'Jana',
    kinder: 'Mila',
    kinderVoll: 'Mila Petersen',
    gliederung: 'DLRG Musterstadt',
    fotoFehlt: fotoAbfragen ? 'Mila' : '',
    grund: 'Du bekommst diese E-Mail, weil Mila Petersen angemeldet ist.',
    tickets: [],
  },
})

/** Vorname der Person, deren Name unter E-Mails einer Gliederung steht: wer den Entwurf angelegt hat */
async function vorname(accountId: string, rundmailId?: string) {
  const select = { person: { select: { firstname: true } } } as const
  const rundmail = rundmailId
    ? await prisma.rundmail.findUnique({ where: { id: rundmailId }, select: { createdBy: { select } } })
    : null
  const konto = rundmail?.createdBy ?? (await prisma.account.findUniqueOrThrow({ where: { id: accountId }, select }))
  return konto.person.firstname
}

/** So kommt die E-Mail bei der ersten Person der Auswahl an. Links zum Hochladen ohne Login stehen hier nicht drin. */
export const emailVorschauProcedure = defineProtectedMutateProcedure({
  key: 'vorschau',
  recht: 'emails.ansehen',
  inputSchema: empfaengerInput.extend({ nachricht: nachrichtSchema, id: z.string().uuid().optional() }),
  async handler({ ctx, input: { bereich, auswahl, programmhinweis, nachricht, id } }) {
    // Eine gespeicherte E-Mail gehört dem, der sie geschrieben hat, auch wenn der Landesverband sie ansieht
    const { veranstaltungId, gliederung } = id
      ? await requireRundmail(ctx, 'emails.ansehen', id)
      : await requireBereich(ctx, 'emails.ansehen', bereich)
    requireAuswahl(ctx, auswahl, { veranstaltungId, gliederungId: gliederung?.id ?? null })
    const veranstaltung = await ladeMailVeranstaltung(veranstaltungId)
    const gesendet = id
      ? await prisma.rundmailEmpfaenger.findFirst({ where: { rundmailId: id }, orderBy: { id: 'asc' } })
      : null
    const empfaenger = gesendet
      ? { ...gesendet, werte: gesendet.werte as unknown as Empfaengerwerte }
      : ((await ladeEmpfaenger(veranstaltung, gliederung, auswahl, programmhinweis)).empfaenger[0] ?? beispielFuer(veranstaltung))
    const absender: Absender = { veranstaltung, gliederung, schreibt: await vorname(ctx.accountId, id) }
    const { betreff, html } = await baueRundmail(nachricht, absender, await ladeAussehen(veranstaltungId), empfaenger)
    return { betreff, html, bei: empfaenger.werte.vorname === 'zusammen' ? empfaenger.name : empfaenger.werte.vorname }
  },
})

/** Schickt die gespeicherte E-Mail an die eigene Adresse */
export const emailTestSendenProcedure = defineProtectedMutateProcedure({
  key: 'testSenden',
  recht: 'emails.bearbeiten',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input }) {
    const { id, veranstaltungId, gliederung } = await requireRundmail(ctx, 'emails.bearbeiten', input.id)
    const [rundmail, veranstaltung, aussehen, { email }] = await Promise.all([
      prisma.rundmail.findUniqueOrThrow({ where: { id }, include: { anhaenge: { include: { file: true } } } }),
      ladeMailVeranstaltung(veranstaltungId),
      ladeAussehen(veranstaltungId),
      prisma.account.findUniqueOrThrow({ where: { id: ctx.accountId }, select: { email: true } }),
    ])
    const { empfaenger } = await ladeEmpfaenger(
      veranstaltung,
      gliederung,
      auswahlSchema.parse(rundmail.auswahl),
      rundmail.programmhinweis
    )
    const mail = await baueRundmail(
      { ...rundmail, inhalt: inhaltSchema.parse(rundmail.inhalt) },
      { veranstaltung, gliederung, schreibt: await vorname(ctx.accountId, id) },
      aussehen,
      empfaenger[0] ?? beispielFuer(veranstaltung)
    )
    await versende({
      from: { email: ABSENDER, name: absenderName(gliederung, aussehen.fussName) },
      to: [email],
      replyTo: rundmail.antwortAn ?? undefined,
      subject: `Test: ${mail.betreff}`,
      html: mail.html,
      text: mail.text,
      attachments: await ladeAnhaenge(rundmail.anhaenge),
      categories: ['rundmail', 'test'],
    })
    return { email }
  },
})

/** Verschickt im Hintergrund. Was dabei liegen bleibt, holt der Zeitplaner nach. */
function starteVersand(id: string) {
  versendeRundmail(id).catch((error: unknown) => logger.error(`Rundmail ${id} ist unterbrochen`, error))
}

export const emailSendenProcedure = defineProtectedMutateProcedure({
  key: 'senden',
  recht: 'emails.senden',
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    /** Ohne Zeitpunkt geht die E-Mail sofort raus */
    geplantFuer: z.date().nullable(),
  }),
  async handler({ ctx, input: { id, geplantFuer } }) {
    const { stand, veranstaltungId } = await requireRundmail(ctx, 'emails.senden', id)
    if (stand !== 'ENTWURF' && stand !== 'GEPLANT') throw falsch('Die E-Mail ist schon unterwegs.')
    const rundmail = await prisma.rundmail.findUniqueOrThrow({ where: { id }, select: { betreff: true, inhalt: true } })
    if (rundmail.betreff === '') throw falsch('Es fehlt der Betreff.')
    if (!hatText(inhaltSchema.parse(rundmail.inhalt).content)) throw falsch('Die E-Mail hat noch keinen Text.')
    if (geplantFuer !== null && geplantFuer <= new Date()) throw falsch('Der Zeitpunkt liegt in der Vergangenheit.')

    const { count } = await prisma.rundmail.updateMany({
      where: { id, stand },
      data: { gesendetVonId: ctx.accountId, geplantFuer, stand: geplantFuer ? 'GEPLANT' : 'ENTWURF' },
    })
    if (count === 0) throw falsch('Die E-Mail ist schon unterwegs.')
    if (geplantFuer === null) {
      const ergebnis = await gebeFrei(id)
      if (ergebnis === 'leer') throw falsch('In dieser Auswahl ist niemand mit einer E-Mail-Adresse.')
      if (ergebnis === 'verboten') throw new TRPCError({ code: 'FORBIDDEN', message: 'Für diese Auswahl fehlt dir das Recht.' })
      if (ergebnis === 'frei') starteVersand(id)
    } else {
      await logActivity({
        type: 'UPDATE',
        description: `Versand der E-Mail „${rundmail.betreff}“ geplant`,
        subjectType: 'veranstaltung',
        subjectId: veranstaltungId,
        causerId: ctx.accountId,
      })
    }
  },
})

function hatText(knoten: { type: string; text?: string; content?: unknown }[]): boolean {
  return knoten.some(
    ({ type, text, content }) =>
      (type === 'text' && text?.trim()) || (Array.isArray(content) && hatText(content as Parameters<typeof hatText>[0]))
  )
}

/** Macht aus einer geplanten E-Mail wieder einen Entwurf */
export const emailPlanungAufhebenProcedure = defineProtectedMutateProcedure({
  key: 'planungAufheben',
  recht: 'emails.senden',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input }) {
    const { id } = await requireRundmail(ctx, 'emails.senden', input.id)
    const { count } = await prisma.rundmail.updateMany({
      where: { id, stand: 'GEPLANT' },
      data: { stand: 'ENTWURF', geplantFuer: null },
    })
    if (count === 0) throw falsch('Die E-Mail ist nicht mehr geplant.')
  },
})

/** Adressen, bei denen der Versand gescheitert ist */
export const emailNichtZugestelltProcedure = defineProtectedQueryProcedure({
  key: 'nichtZugestellt',
  recht: 'emails.ansehen',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input }) {
    const { id, ...wo } = await requireRundmail(ctx, 'emails.ansehen', input.id)
    const { kontakt } = sichtbareAngaben(ctx, { ...wo, gliederungId: wo.gliederungId ?? '' })
    const liste = await prisma.rundmailEmpfaenger.findMany({
      where: { rundmailId: id, stand: 'FEHLGESCHLAGEN' },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, email: true, grund: true, anmeldungIds: true },
    })
    return liste.map(({ anmeldungIds, email, ...eintrag }) => ({
      ...eintrag,
      email: kontakt ? email : '',
      // Adressen von Ansprechpersonen gehören zu ihrem Konto
      aenderbar: anmeldungIds.length > 0,
    }))
  },
})

/** Berichtigt die Adresse bei den Personen, um die es ging, und in dieser E-Mail */
export const emailAdresseAendernProcedure = defineProtectedMutateProcedure({
  key: 'adresseAendern',
  recht: 'emails.bearbeiten',
  inputSchema: z.strictObject({
    empfaengerId: z.string().uuid(),
    email: z.string().trim().toLowerCase().email('Das ist keine gültige E-Mail-Adresse.'),
  }),
  async handler({ ctx, input: { empfaengerId, email } }) {
    const empfaenger = await prisma.rundmailEmpfaenger.findUniqueOrThrow({ where: { id: empfaengerId } })
    const { id: rundmailId, veranstaltungId, gliederung } = await requireRundmail(ctx, 'emails.bearbeiten', empfaenger.rundmailId)
    const { anmeldungIds } = empfaenger
    if (anmeldungIds.length === 0) throw falsch('Diese Adresse gehört zu einem Konto und lässt sich nur dort ändern.')
    for (const id of anmeldungIds) await requireManagedAnmeldung(ctx, 'anmeldungen.bearbeiten', id)

    const anmeldungen = await prisma.anmeldung.findMany({ where: { id: { in: anmeldungIds } }, select: { ...mailAnmeldungSelect, personId: true } })
    const veranstaltung = await ladeMailVeranstaltung(veranstaltungId)
    const werte = werteFuer(anmeldungen, email, veranstaltung, gliederung?.name)
    await prisma.$transaction(async (tx) => {
      const where = { id: empfaengerId, stand: 'FEHLGESCHLAGEN' } as const
      const schonErreicht = await tx.rundmailEmpfaenger.count({ where: { rundmailId, email, id: { not: empfaengerId } } })
      // Unter der neuen Adresse kam die E-Mail schon an, dann ist hier nichts mehr zu senden
      const { count } = schonErreicht
        ? await tx.rundmailEmpfaenger.deleteMany({ where })
        : await tx.rundmailEmpfaenger.updateMany({ where, data: { email, werte: werte as Prisma.InputJsonValue } })
      if (count === 0) throw falsch('Diese E-Mail ist inzwischen zugestellt.')
      await tx.person.updateMany({ where: { id: { in: anmeldungen.map(({ personId }) => personId) } }, data: { email } })
    })
    for (const { personId } of anmeldungen) {
      await logActivity({
        type: 'UPDATE',
        description: 'E-Mail-Adresse berichtigt',
        subjectType: 'person',
        subjectId: personId,
        causerId: ctx.accountId,
      })
    }
  },
})

export const emailNochmalSendenProcedure = defineProtectedMutateProcedure({
  key: 'nochmalSenden',
  recht: 'emails.senden',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input }) {
    const { id, stand } = await requireRundmail(ctx, 'emails.senden', input.id)
    if (stand !== 'GESENDET') throw falsch('Die E-Mail ist noch unterwegs.')
    const { count } = await prisma.rundmailEmpfaenger.updateMany({
      where: { rundmailId: id, stand: 'FEHLGESCHLAGEN' },
      data: { stand: 'WARTET', grund: null, standSeit: new Date() },
    })
    if (count === 0) throw falsch('Alle E-Mails sind zugestellt.')
    await prisma.rundmail.update({ where: { id }, data: { stand: 'WIRD_GESENDET', gesendetVonId: ctx.accountId } })
    starteVersand(id)
    return { adressen: count }
  },
})
