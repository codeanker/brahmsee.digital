import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { managedUnterveranstaltungWhere } from '../../util/accessScope.js'

export const faqDeleteProcedure = defineProtectedMutateProcedure({
  key: 'delete',
  recht: 'ausschreibungen.bearbeiten',
  inputSchema: z.string().uuid(),
  handler: async ({ ctx, input }) => {
    await prisma.faq.delete({
      where: {
        id: input,
        category: { unterveranstaltung: managedUnterveranstaltungWhere(ctx, 'ausschreibungen.bearbeiten') },
      },
    })

    // delete empty categories
    await prisma.faqCategory.deleteMany({
      where: {
        faqs: {
          every: {
            id: input,
          },
        },
      },
    })
  },
})
