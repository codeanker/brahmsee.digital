import z from 'zod'

import { groupBy } from '@codeanker/helpers'
import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedUnterveranstaltungWhere, requireManagedUnterveranstaltung } from '../../util/accessScope.js'

export async function listFaqs(unterveranstaltungId: string) {
  const list = await prisma.faq.findMany({
    where: {
      unterveranstaltung: {
        some: {
          id: unterveranstaltungId,
        },
      },
    },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      question: true,
      answer: true,
      category: {
        select: {
          name: true,
        },
      },
    },
  })

  return groupBy(
    list.map((v) => ({ ...v, category: v.category.name })),
    ({ category }) => category
  )
}

export const faqListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  recht: 'ausschreibungen.ansehen',
  inputSchema: z.strictObject({
    unterveranstaltungId: z.string().uuid(),
  }),
  handler: async ({ ctx, input }) => {
    await requireManagedUnterveranstaltung(ctx, 'ausschreibungen.ansehen', input.unterveranstaltungId)
    return listFaqs(input.unterveranstaltungId)
  },
})

export const faqCategorySearchProcedure = defineProtectedQueryProcedure({
  key: 'searchCategory',
  recht: 'ausschreibungen.bearbeiten',
  inputSchema: z.strictObject({
    term: z.string().optional(),
  }),
  handler: async ({ ctx, input: { term } }) => {
    const result = await prisma.faqCategory.findMany({
      take: 10,
      orderBy: {
        name: 'asc',
      },
      where: {
        name: {
          contains: term,
        },
        unterveranstaltung: managedUnterveranstaltungWhere(ctx, 'ausschreibungen.bearbeiten'),
      },
      select: {
        name: true,
      },
    })

    return result.map((c) => c.name)
  },
})
