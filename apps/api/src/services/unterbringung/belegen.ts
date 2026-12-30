import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireVeranstaltung } from '../../util/zugriff.js'
import { belegungSchema } from './belegung.schema.js'
import { requireGruppen } from './requireRaum.js'

const recht = 'unterbringung.bearbeiten'

/**
 * Verteilt Gliederungen auf Räume. Mit `ersetzen` verlassen sie vorher ihre bisherigen Räume, sonst kommen die Zahlen
 * zu den vorhandenen dazu.
 */
export const belegenProcedure = defineProtectedMutateProcedure({
  key: 'belegen',
  recht,
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    gruppenIds: z.array(z.string().uuid()).min(1).max(200),
    ersetzen: z.boolean(),
    belegungen: z.array(belegungSchema.extend({ raumId: z.string().uuid() })).max(1000),
    bemerkung: z.string().trim().max(200).optional(),
  }),
  async handler({ ctx, input: { veranstaltungId, gruppenIds, ersetzen, belegungen, bemerkung } }) {
    requireVeranstaltung(ctx, recht, veranstaltungId)
    if (belegungen.some(({ gruppeId }) => !gruppenIds.includes(gruppeId))) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Eine Gliederung ist nicht ausgewählt.' })
    }
    await requireGruppen(veranstaltungId, gruppenIds)
    const raumIds = Array.from(new Set(belegungen.map(({ raumId }) => raumId)))
    const raeume = await prisma.schlafraum.count({ where: { id: { in: raumIds }, unterkunft: { veranstaltungId } } })
    if (raeume !== raumIds.length) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Ein Raum gehört nicht zu dieser Veranstaltung.' })
    }

    await prisma.$transaction(async (tx) => {
      if (ersetzen) {
        await tx.belegung.deleteMany({
          where: { unterveranstaltungId: { in: gruppenIds }, schlafraum: { unterkunft: { veranstaltungId } } },
        })
      }
      for (const { gruppeId, raumId, weiblich, maennlich, divers } of belegungen) {
        if (weiblich + maennlich + divers === 0) continue
        await tx.belegung.upsert({
          where: { schlafraumId_unterveranstaltungId: { schlafraumId: raumId, unterveranstaltungId: gruppeId } },
          create: { schlafraumId: raumId, unterveranstaltungId: gruppeId, weiblich, maennlich, divers },
          update: { weiblich: { increment: weiblich }, maennlich: { increment: maennlich }, divers: { increment: divers } },
        })
      }
      if (bemerkung) await tx.schlafraum.updateMany({ where: { id: { in: raumIds } }, data: { bemerkung } })
      // Wer einen festen Raum hatte, den die Gliederung nicht mehr belegt, hat danach keinen mehr
      const personen = await tx.anmeldung.findMany({
        where: { unterveranstaltungId: { in: gruppenIds }, schlafraumId: { not: null } },
        select: { id: true, unterveranstaltungId: true, schlafraum: { select: { belegungen: true } } },
      })
      const ohneRaum = personen.filter(
        ({ unterveranstaltungId, schlafraum }) =>
          !schlafraum?.belegungen.some((belegung) => belegung.unterveranstaltungId === unterveranstaltungId)
      )
      await tx.anmeldung.updateMany({
        where: { id: { in: ohneRaum.map(({ id }) => id) } },
        data: { schlafraumId: null, bett: null },
      })
    })
  },
})

/** Legt fest, in welchem Raum eine Person schläft. Zur Wahl stehen die Räume, die ihre Gliederung belegt. */
export const schlafplatzPatchProcedure = defineProtectedMutateProcedure({
  key: 'schlafplatzPatch',
  recht,
  inputSchema: z.strictObject({ anmeldungId: z.string().uuid(), raumId: z.string().uuid().nullable() }),
  async handler({ ctx, input: { anmeldungId, raumId } }) {
    const anmeldung = await prisma.anmeldung.findUnique({
      where: { id: anmeldungId },
      select: {
        schlafraumId: true,
        unterveranstaltungId: true,
        unterveranstaltung: { select: { veranstaltungId: true } },
      },
    })
    if (anmeldung === null) throw new TRPCError({ code: 'NOT_FOUND' })
    requireVeranstaltung(ctx, recht, anmeldung.unterveranstaltung.veranstaltungId)
    if (raumId !== null) {
      const belegung = await prisma.belegung.findFirst({
        where: { schlafraumId: raumId, unterveranstaltungId: anmeldung.unterveranstaltungId },
        select: { id: true },
      })
      if (belegung === null) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Dieser Raum ist nicht für die Gliederung vorgesehen.' })
      }
    }
    await prisma.anmeldung.update({
      where: { id: anmeldungId },
      // Die Nummer des Betts gilt nur für das bisherige Zimmer
      data: { schlafraumId: raumId, bett: raumId === anmeldung.schlafraumId ? undefined : null },
    })
  },
})
