import { Role, type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { requireOwnNewFiles } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { kurzeIban } from '../../util/iban.js'
import { heute, requireVeranstaltung, type Actor } from '../../util/zugriff.js'
import { fileCreateSchema, handleFileUpload } from '../file/fileCreate.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { eingangWhere, ibanSchema } from './buchungen.js'
import { dateiAnsicht, personName } from './laden.js'
import { centSchema } from './plan.js'

const alle = [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER]
const id = z.string().uuid()

/** Veranstaltungen, für die jemand Belege abgibt: als Crew oder mit einer Rolle */
const belegVeranstaltungWhere = (actor: Actor): Prisma.VeranstaltungWhereInput => ({
  OR: [
    {
      unterveranstaltungen: {
        some: {
          type: 'CREW',
          Anmeldung: {
            some: { status: 'BESTAETIGT', OR: [{ accountId: actor.accountId }, { person: { account: { id: actor.accountId } } }] },
          },
        },
      },
    },
    ...actor.zugriffe.flatMap(({ ziel }): Prisma.VeranstaltungWhereInput[] =>
      ziel.art === 'plattform' ? [{ id: { not: '' } }] : ziel.art === 'veranstaltung' ? [{ id: ziel.veranstaltungId }] : []
    ),
  ],
})

const belegVeranstaltungen = (actor: Actor) =>
  prisma.veranstaltung.findMany({
    where: belegVeranstaltungWhere(actor),
    orderBy: { beginn: 'desc' },
    select: { id: true, name: true, ende: true },
  })

async function requireBelege(actor: Actor, veranstaltungId?: string | null) {
  const count = await prisma.veranstaltung.count({
    where: { AND: [belegVeranstaltungWhere(actor), veranstaltungId ? { id: veranstaltungId } : {}] },
  })
  if (count === 0) throw new TRPCError({ code: 'FORBIDDEN', message: 'Belege kann nur die Crew einreichen.' })
}

const dateiarten = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'] as const

/** Platz für ein Foto oder PDF, das danach hochgeladen wird */
export const finanzenBelegDateiProcedure = defineProtectedMutateProcedure({
  key: 'belegDatei',
  roleIds: alle,
  inputSchema: fileCreateSchema.extend({
    mimetype: z.enum(dateiarten, { message: 'Belege gehen als Foto oder PDF.' }),
    size: z.number().int().min(1).max(20_000_000, 'Die Datei ist größer als 20 MB.'),
  }),
  async handler({ ctx, input }) {
    await requireBelege(ctx)
    return handleFileUpload(input, ctx.accountId)
  },
})

/** Legt einen Beleg in den Eingang. Alles außer der Datei kann später dazukommen. */
export const finanzenBelegCreateProcedure = defineProtectedMutateProcedure({
  key: 'belegCreate',
  roleIds: alle,
  inputSchema: z.strictObject({
    dateiId: id,
    notiz: z.string().trim().max(200).optional(),
    betrag: centSchema.nullish(),
    veranstaltungId: id.nullish(),
  }),
  async handler({ ctx, input: { notiz, ...daten } }) {
    await requireBelege(ctx, daten.veranstaltungId)
    await requireOwnNewFiles(ctx.accountId, [daten.dateiId])
    return prisma.beleg.create({ data: { ...daten, notiz: notiz || null, vonId: ctx.accountId }, select: { id: true } })
  },
})

/** Reicht eine Auslage mit Beleg ein. Sie muss noch geprüft werden. */
export const finanzenAuslageEinreichenProcedure = defineProtectedMutateProcedure({
  key: 'auslageEinreichen',
  roleIds: alle,
  inputSchema: z.strictObject({
    belegId: id,
    veranstaltungId: id,
    betreff: z.string().trim().min(1).max(200),
    betrag: centSchema.min(1),
    datum: tagSchema,
  }),
  async handler({ ctx, input: { belegId, ...daten } }) {
    await requireBelege(ctx, daten.veranstaltungId)
    if (daten.datum > heute()) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Das Datum liegt in der Zukunft.' })
    const { person, bankverbindung } = await prisma.account.findUniqueOrThrow({
      where: { id: ctx.accountId },
      select: { person: { select: { id: true, firstname: true, lastname: true } }, bankverbindung: true },
    })
    if (bankverbindung === null) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Trage zuerst ein, auf welches Konto das Geld gehen soll.' })
    }
    await prisma.$transaction(async (tx) => {
      const buchung = await tx.finanzbuchung.create({
        data: {
          ...daten,
          richtung: 'AUSGABE',
          zahlweg: 'AUSGELEGT',
          stand: 'ZU_PRUEFEN',
          gegenueber: personName(person),
          personId: person.id,
          iban: bankverbindung.iban,
          kontoinhaber: bankverbindung.inhaber,
          createdById: ctx.accountId,
        },
      })
      const { count } = await tx.beleg.updateMany({
        where: { id: belegId, vonId: ctx.accountId, buchungId: null, fahrt: null },
        data: { buchungId: buchung.id, veranstaltungId: daten.veranstaltungId, betrag: daten.betrag },
      })
      if (count === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Dieser Beleg lässt sich nicht einreichen.' })
    })
  },
})

/** Die eigenen Belege mit ihrem Stand, dazu was für das Einreichen gebraucht wird */
export const finanzenEigeneBelegeProcedure = defineProtectedQueryProcedure({
  key: 'eigeneBelege',
  roleIds: alle,
  inputSchema: z.void(),
  async handler({ ctx }) {
    const [veranstaltungen, belege, konto, formular] = await Promise.all([
      belegVeranstaltungen(ctx),
      prisma.beleg.findMany({
        where: { vonId: ctx.accountId, fahrt: null },
        orderBy: { createdAt: 'desc' },
        include: { datei: true, buchung: { select: { betreff: true, datum: true, betrag: true, stand: true, ablehnungsgrund: true } } },
      }),
      prisma.bankverbindung.findUnique({ where: { accountId: ctx.accountId } }),
      prisma.reisekostenfreigabe.findFirst({
        where: {
          erlaubt: true,
          gesendetAm: { not: null },
          anmeldung: { status: 'BESTAETIGT', OR: [{ accountId: ctx.accountId }, { person: { account: { id: ctx.accountId } } }] },
        },
        orderBy: { gesendetAm: 'desc' },
        select: { id: true },
      }),
    ])
    return {
      veranstaltungen,
      konto: konto && { inhaber: konto.inhaber, iban: kurzeIban(konto.iban) },
      /** Persönliches Reisekostenformular, falls eins verschickt ist */
      formularId: formular?.id ?? null,
      belege: await Promise.all(
        belege.map(async ({ datei, buchung, createdAt, ...beleg }) => ({
          id: beleg.id,
          betreff: buchung?.betreff ?? beleg.notiz,
          datum: buchung?.datum ?? createdAt,
          betrag: buchung?.betrag ?? beleg.betrag,
          veranstaltungId: beleg.veranstaltungId,
          stand: buchung?.stand ?? ('GESAMMELT' as const),
          grund: buchung?.ablehnungsgrund ?? null,
          datei: await dateiAnsicht(datei),
        }))
      ),
    }
  },
})

/** Konto für Erstattungen. Die volle Nummer gibt es danach nur noch für die, die auszahlen. */
export const finanzenBankverbindungPatchProcedure = defineProtectedMutateProcedure({
  key: 'bankverbindungPatch',
  roleIds: alle,
  inputSchema: z.strictObject({ inhaber: z.string().trim().min(1).max(70), iban: ibanSchema }),
  async handler({ ctx, input }) {
    await requireBelege(ctx)
    await prisma.bankverbindung.upsert({
      where: { accountId: ctx.accountId },
      create: { accountId: ctx.accountId, ...input },
      update: input,
    })
  },
})

async function loescheBeleg(where: Prisma.BelegWhereInput) {
  const beleg = await prisma.beleg.findFirst({ where, select: { id: true, dateiId: true } })
  if (beleg === null) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Dieser Beleg lässt sich nicht löschen.' })
  await prisma.$transaction([
    prisma.beleg.delete({ where: { id: beleg.id } }),
    prisma.file.delete({ where: { id: beleg.dateiId } }),
  ])
}

/** Löscht einen eigenen Beleg, solange er nicht eingereicht ist */
export const finanzenEigenerBelegRemoveProcedure = defineProtectedMutateProcedure({
  key: 'eigenerBelegRemove',
  roleIds: alle,
  inputSchema: z.strictObject({ id }),
  handler: ({ ctx, input }) => loescheBeleg({ id: input.id, vonId: ctx.accountId, buchungId: null, fahrt: null }),
})

/** Belege, die noch zu keiner Buchung gehören, dazu die Buchungen ohne Beleg */
export const finanzenEingangProcedure = defineProtectedQueryProcedure({
  key: 'eingang',
  recht: 'finanzen.ansehen',
  inputSchema: z.strictObject({ veranstaltungId: id }),
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'finanzen.ansehen', veranstaltungId)
    const belege = await prisma.beleg.findMany({
      where: eingangWhere(veranstaltungId),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { datei: true, von: { select: { person: { select: { id: true, firstname: true, lastname: true } } } } },
    })
    return Promise.all(
      belege.map(async ({ datei, von, ...beleg }) => ({
        id: beleg.id,
        createdAt: beleg.createdAt,
        notiz: beleg.notiz,
        betrag: beleg.betrag,
        veranstaltungId: beleg.veranstaltungId,
        von: von && { id: von.person.id, name: personName(von.person) },
        datei: await dateiAnsicht(datei),
      }))
    )
  },
})

export const finanzenBelegRemoveProcedure = defineProtectedMutateProcedure({
  key: 'belegRemove',
  recht: 'finanzen.bearbeiten',
  inputSchema: z.strictObject({ veranstaltungId: id, id }),
  async handler({ ctx, input }) {
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', input.veranstaltungId)
    await loescheBeleg({ id: input.id, ...eingangWhere(input.veranstaltungId) })
    await logActivity({
      type: 'DELETE',
      description: 'Beleg aus dem Eingang gelöscht',
      subjectType: 'veranstaltung',
      subjectId: input.veranstaltungId,
      causerId: ctx.accountId,
    })
  },
})
