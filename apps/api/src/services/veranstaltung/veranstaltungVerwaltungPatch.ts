import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { syncMahlzeiten } from './mahlzeiten.js'
import { mahlzeitTypenSchema, requireZeitraum, veranstaltungDataSchema } from './veranstaltung.schema.js'
import { requireVeranstaltung } from '../../util/zugriff.js'

export const veranstaltungVerwaltungPatchProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungPatch',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    data: veranstaltungDataSchema.partial(),
    /** Ohne Angabe bleiben die Arten, die es schon gibt */
    mahlzeiten: mahlzeitTypenSchema.optional(),
  }),
  async handler({ ctx, input: { id, data, mahlzeiten } }) {
    requireVeranstaltung(ctx, 'einstellungen.bearbeiten', id)

    const veranstaltung = await prisma.$transaction(async (tx) => {
      const vorher = await tx.veranstaltung.findUniqueOrThrow({
        where: { id },
        select: {
          beginn: true,
          ende: true,
          aufbauBeginn: true,
          meldebeginn: true,
          meldeschluss: true,
          mahlzeiten: { distinct: ['type'], select: { type: true } },
        },
      })
      const aktualisiert = await tx.veranstaltung.update({
        where: { id },
        data,
        select: { id: true, beginn: true, ende: true, aufbauBeginn: true, meldebeginn: true, meldeschluss: true },
      })
      requireZeitraum(aktualisiert)

      const neuerZeitraum =
        vorher.beginn.getTime() !== aktualisiert.beginn.getTime() ||
        vorher.ende.getTime() !== aktualisiert.ende.getTime() ||
        vorher.aufbauBeginn?.getTime() !== aktualisiert.aufbauBeginn?.getTime()
      if (mahlzeiten !== undefined || neuerZeitraum) {
        await syncMahlzeiten(tx, aktualisiert, mahlzeiten ?? vorher.mahlzeiten.map(({ type }) => type))
      }
      return aktualisiert
    })

    await logActivity({
      type: 'UPDATE',
      description: 'Einstellungen der Veranstaltung geändert',
      subjectType: 'veranstaltung',
      subjectId: id,
      causerId: ctx.accountId,
    })
    return { id: veranstaltung.id }
  },
})
