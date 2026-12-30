import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedUnterveranstaltung } from '../../util/accessScope.js'

/** Legt die Reihenfolge aller Fragen einer Ausschreibung fest */
export const faqOrderProcedure = defineProtectedMutateProcedure({
  key: 'order',
  recht: 'ausschreibungen.bearbeiten',
  inputSchema: z.strictObject({
    unterveranstaltungId: z.string().uuid(),
    ids: z.array(z.string().uuid()).max(200),
  }),
  handler: async ({ ctx, input: { unterveranstaltungId, ids } }) => {
    await requireManagedUnterveranstaltung(ctx, 'ausschreibungen.bearbeiten', unterveranstaltungId)

    const anzahl = await prisma.faq.count({ where: { id: { in: ids }, category: { unterveranstaltungId } } })
    if (anzahl !== ids.length) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Die Fragen haben sich geändert. Lade die Seite neu.' })
    }
    await prisma.$transaction(ids.map((id, position) => prisma.faq.update({ where: { id }, data: { position } })))
  },
})
