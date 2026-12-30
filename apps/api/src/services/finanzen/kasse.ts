import { TRPCError } from '@trpc/server'
import z from 'zod'

import { dayjs } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { heute, requireVeranstaltung } from '../../util/zugriff.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { buche, sicherePosten, sperreKasse } from './buchen.js'
import { centSchema } from './plan.js'
import { istStueckelung, rechneKassenbuch, zaehleGeld } from './rechnen.js'

const inputSchema = z.strictObject({ veranstaltungId: z.string().uuid() })

export const stueckSchema = z
  .record(z.string(), z.number().int().min(0).max(100_000))
  .refine(istStueckelung, { message: 'Diesen Schein gibt es nicht.' })

/** Kassenbuch der Barkasse mit den Zählungen */
export const finanzenKasseProcedure = defineProtectedQueryProcedure({
  key: 'kasse',
  recht: 'finanzen.ansehen',
  inputSchema,
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'finanzen.ansehen', veranstaltungId)
    const [finanzplan, zeilen, zaehlungen, veranstaltung] = await Promise.all([
      prisma.finanzplan.findUnique({
        where: { veranstaltungId },
        select: { kassenanfang: true, kassenanfangAm: true, kasseVerantwortlich: true },
      }),
      prisma.finanzbuchung.findMany({
        where: { veranstaltungId, kassennummer: { not: null } },
        orderBy: { kassennummer: 'asc' },
        select: {
          id: true,
          kassennummer: true,
          datum: true,
          betreff: true,
          richtung: true,
          betrag: true,
          posten: { select: { name: true } },
        },
      }),
      prisma.kassenzaehlung.findMany({
        where: { veranstaltungId },
        orderBy: [{ datum: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, datum: true, createdAt: true, gezaehlt: true, soll: true, gezaehltVon: true, geprueftVon: true },
      }),
      prisma.veranstaltung.findUniqueOrThrow({
        where: { id: veranstaltungId },
        select: { name: true, beginn: true, ende: true, aufbauBeginn: true },
      }),
    ])
    return {
      veranstaltungId,
      veranstaltung,
      anfang: finanzplan?.kassenanfang ?? 0,
      anfangAm: finanzplan?.kassenanfangAm ?? null,
      verantwortlich: finanzplan?.kasseVerantwortlich ?? null,
      zeilen,
      zaehlungen,
    }
  },
})

/** Anfangsbestand und verantwortliche Person. Der Anfangsbestand steht fest, sobald etwas gebucht ist. */
export const finanzenKassePatchProcedure = defineProtectedMutateProcedure({
  key: 'kassePatch',
  recht: 'finanzen.bearbeiten',
  inputSchema: inputSchema.extend({
    anfang: centSchema,
    anfangAm: tagSchema.nullable(),
    verantwortlich: z.string().trim().max(100),
  }),
  async handler({ ctx, input: { veranstaltungId, anfang, anfangAm, verantwortlich } }) {
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', veranstaltungId)
    await prisma.$transaction(async (tx) => {
      await sperreKasse(tx, veranstaltungId)
      const [bisher, gebucht] = await Promise.all([
        tx.finanzplan.findUnique({ where: { veranstaltungId }, select: { kassenanfang: true } }),
        tx.finanzbuchung.count({ where: { veranstaltungId, kassennummer: { not: null } } }),
      ])
      if (gebucht > 0 && (bisher?.kassenanfang ?? 0) !== anfang) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Der Anfangsbestand lässt sich nicht mehr ändern, weil schon gebucht ist.',
        })
      }
      const daten = { kassenanfang: anfang, kassenanfangAm: anfangAm, kasseVerantwortlich: verantwortlich || null }
      await tx.finanzplan.upsert({ where: { veranstaltungId }, create: { veranstaltungId, ...daten }, update: daten })
    })
  },
})

/** Schließt eine Zählung ab und bucht den Unterschied zum Kassenbuch */
export const finanzenKasseZaehlenProcedure = defineProtectedMutateProcedure({
  key: 'kasseZaehlen',
  recht: 'finanzen.bearbeiten',
  inputSchema: inputSchema.extend({
    datum: tagSchema,
    stueck: stueckSchema,
    /** Bestand, den die Person beim Zählen gesehen hat */
    soll: z.number().int(),
    gezaehltVon: z.string().trim().min(1).max(100),
    geprueftVon: z.string().trim().min(1).max(100),
  }),
  async handler({ ctx, input: { soll: erwartet, ...input } }) {
    const { veranstaltungId, datum, stueck } = input
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', veranstaltungId)
    if (datum > heute()) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Der Tag liegt in der Zukunft.' })
    if (input.gezaehltVon.toLowerCase() === input.geprueftVon.toLowerCase()) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Zählen und Prüfen übernehmen zwei verschiedene Personen.' })
    }
    const gezaehlt = zaehleGeld(stueck)
    await prisma.$transaction(async (tx) => {
      await sperreKasse(tx, veranstaltungId)
      const [finanzplan, zeilen] = await Promise.all([
        tx.finanzplan.findUnique({ where: { veranstaltungId }, select: { kassenanfang: true } }),
        tx.finanzbuchung.findMany({
          where: { veranstaltungId, kassennummer: { not: null } },
          select: { richtung: true, betrag: true },
        }),
      ])
      const soll = rechneKassenbuch(finanzplan?.kassenanfang ?? 0, zeilen).bestand
      if (soll !== erwartet) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Inzwischen ist etwas gebucht worden. Prüfe den Soll-Betrag noch einmal.' })
      }
      const differenz = gezaehlt - soll
      const buchung =
        differenz === 0
          ? null
          : await buche(tx, {
              veranstaltungId,
              datum,
              betreff: `Differenz der Zählung vom ${dayjs(datum).format('dddd')}`,
              gegenueber: 'Kasse',
              richtung: differenz > 0 ? 'EINNAHME' : 'AUSGABE',
              betrag: Math.abs(differenz),
              zahlweg: 'KASSE',
              postenId: (await sicherePosten(tx, veranstaltungId, 'KASSENDIFFERENZEN')).id,
              createdById: ctx.accountId,
            })
      await tx.kassenzaehlung.create({
        data: { ...input, gezaehlt, soll, createdById: ctx.accountId, buchungId: buchung?.id },
      })
    })
    await logActivity({
      type: 'CREATE',
      description: 'Kasse gezählt',
      subjectType: 'veranstaltung',
      subjectId: veranstaltungId,
      causerId: ctx.accountId,
    })
  },
})
