import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { requireVeranstaltung } from '../../util/zugriff.js'
import { ladePlan } from './plan.js'

/** Der ganze Belegungsplan einer Veranstaltung. Alle Ansichten rechnen mit denselben Daten. */
export const unterbringungGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  recht: 'unterbringung.ansehen',
  inputSchema: z.strictObject({ veranstaltungId: z.string().uuid() }),
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'unterbringung.ansehen', veranstaltungId)
    const { ort } = await prisma.veranstaltung.findUniqueOrThrow({
      where: { id: veranstaltungId },
      select: { ort: { select: { name: true } } },
    })
    return { ort: ort?.name ?? null, ...(await ladePlan(veranstaltungId)) }
  },
})
