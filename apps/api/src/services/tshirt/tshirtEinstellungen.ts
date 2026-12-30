import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireOwnNewFiles } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { requireVeranstaltung } from '../../util/zugriff.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'

const cent = z.number().int().min(0).max(100_000)

/** Speichert das Angebot samt Größen. Eine Größe, die schon bestellt oder gebucht ist, lässt sich nur abwählen. */
export const tshirtEinstellungenPatchProcedure = defineProtectedMutateProcedure({
  key: 'einstellungenPatch',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    data: z
      .strictObject({
        aktiv: z.boolean(),
        bezeichnung: z.string().trim().min(1).max(200),
        bestellschluss: tagSchema.nullable(),
        text: z.string().trim().max(1000),
        preisVorbestellt: cent,
        preisVorOrt: cent,
        crewKostenlos: z.boolean(),
        imBeitragEnthalten: z.boolean(),
        motivId: z.string().uuid().nullable(),
        groessen: z
          .array(
            z.strictObject({
              id: z.string().uuid().optional(),
              name: z.string().trim().min(1).max(20),
              kinder: z.boolean(),
              aktiv: z.boolean(),
            })
          )
          .max(40)
          .refine((liste) => new Set(liste.map(({ name }) => name.toLowerCase())).size === liste.length, {
            message: 'Jede Größe darf nur einmal vorkommen.',
          }),
      })
      .refine(({ aktiv, bestellschluss }) => !aktiv || bestellschluss !== null, {
        message: 'Trage einen Bestellschluss ein.',
      }),
  }),
  async handler({ ctx, input: { veranstaltungId, data } }) {
    requireVeranstaltung(ctx, 'einstellungen.bearbeiten', veranstaltungId)
    const { groessen, ...angebot } = data
    const vorher = await prisma.tshirtAngebot.findUnique({
      where: { veranstaltungId },
      select: {
        motivId: true,
        groessen: { select: { id: true, _count: { select: { anmeldungen: true, posten: true } } } },
      },
    })
    if (angebot.motivId !== null && angebot.motivId !== vorher?.motivId) {
      await requireOwnNewFiles(ctx.accountId, [angebot.motivId])
    }
    const bekannt = vorher?.groessen ?? []
    const ids = groessen.flatMap(({ id }) => id ?? [])
    if (ids.some((id) => !bekannt.some((groesse) => groesse.id === id))) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Eine Größe gibt es nicht mehr.' })
    }
    const entfernt = bekannt.filter(({ id }) => !ids.includes(id))
    if (entfernt.some(({ _count }) => _count.anmeldungen + _count.posten > 0)) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Eine bestellte Größe lässt sich nicht löschen, nur abwählen.' })
    }

    await prisma.$transaction(async (tx) => {
      await tx.tshirtAngebot.upsert({
        where: { veranstaltungId },
        create: { ...angebot, veranstaltungId },
        update: angebot,
      })
      await tx.tshirtGroesse.deleteMany({ where: { id: { in: entfernt.map(({ id }) => id) } } })
      for (const [position, { id, ...groesse }] of groessen.entries()) {
        if (id) await tx.tshirtGroesse.update({ where: { id }, data: { ...groesse, position } })
        else await tx.tshirtGroesse.create({ data: { ...groesse, position, veranstaltungId } })
      }
    })
    await logActivity({
      type: 'UPDATE',
      description: 'Einstellungen der T-Shirts geändert',
      subjectType: 'veranstaltung',
      subjectId: veranstaltungId,
      causerId: ctx.accountId,
    })
  },
})
