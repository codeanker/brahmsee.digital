import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedUnterveranstaltung } from '../../util/accessScope.js'
import { faqSchema } from './faqs.schema.js'

export const faqCreateProcedure = defineProtectedMutateProcedure({
  key: 'create',
  recht: 'ausschreibungen.bearbeiten',
  inputSchema: z.strictObject({
    unterveranstaltungId: z.string().uuid(),
    faq: faqSchema,
  }),
  handler: async ({ ctx, input: { faq, unterveranstaltungId } }) => {
    await requireManagedUnterveranstaltung(ctx, 'ausschreibungen.bearbeiten', unterveranstaltungId)

    const { _max } = await prisma.faq.aggregate({
      where: { category: { unterveranstaltungId } },
      _max: { position: true },
    })

    await prisma.faq.create({
      data: {
        position: (_max.position ?? -1) + 1,
        question: faq.question,
        answer: faq.answer,
        unterveranstaltung: {
          connect: {
            id: unterveranstaltungId,
          },
        },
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
