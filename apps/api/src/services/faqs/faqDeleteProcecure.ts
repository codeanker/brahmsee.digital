import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { managedUnterveranstaltungWhere } from '../../util/accessScope.js'

export const faqDeleteProcedure = defineProtectedMutateProcedure({
  key: 'delete',
  roleIds: ['ADMIN', 'GLIEDERUNG_ADMIN'],
  inputSchema: z.string().uuid(),
  handler: async ({ ctx, input }) => {
    await prisma.faq.delete({
      where: {
        id: input,
        category: { unterveranstaltung: managedUnterveranstaltungWhere(ctx) },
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
