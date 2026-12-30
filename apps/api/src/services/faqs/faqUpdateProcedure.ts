import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedUnterveranstaltung } from '../../util/accessScope.js'
import { faqSchema } from './faqs.schema.js'

export const faqUpdateProcedure = defineProtectedMutateProcedure({
  key: 'update',
  recht: 'ausschreibungen.bearbeiten',
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    unterveranstaltungId: z.string().uuid(),
    faq: faqSchema,
  }),
  handler: async ({ ctx, input: { id, unterveranstaltungId, faq } }) => {
    await requireManagedUnterveranstaltung(ctx, 'ausschreibungen.bearbeiten', unterveranstaltungId)

    await prisma.faq.update({
      where: {
        id,
        category: { unterveranstaltungId },
      },
      data: {
        question: faq.question,
        answer: faq.answer,
        category: {
          connectOrCreate: {
            create: {
              name: faq.category,
              unterveranstaltungId,
            },
            where: {
              name_unterveranstaltungId: {
                name: faq.category,
                unterveranstaltungId,
              },
            },
          },
        },
      },
    })
  },
})
