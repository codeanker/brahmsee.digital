import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { requireManagedAnmeldung } from '../../util/accessScope.js'
import { TRPCError } from '@trpc/server'

const personSelect = { select: { person: { select: { firstname: true, lastname: true } } } } as const

/**
 * Änderungen und interne Notizen zu einer Anmeldung, die neuesten zuerst.
 */
export const anmeldungVerlaufProcedure = defineProtectedQueryProcedure({
  key: 'verlauf',
  recht: 'anmeldungen.ansehen',
  inputSchema: z.strictObject({ anmeldungId: z.string().uuid() }),
  async handler({ ctx, input }) {
    const { id } = await requireManagedAnmeldung(ctx, 'anmeldungen.ansehen', input.anmeldungId)
    const { personId } = await prisma.anmeldung.findUniqueOrThrow({ where: { id }, select: { personId: true } })

    const [activities, notizen] = await Promise.all([
      prisma.activity.findMany({
        where: {
          OR: [
            { subjectType: 'anmeldung', subjectId: id },
            { subjectType: 'person', subjectId: personId, type: 'UPDATE' },
            { subjectType: 'customFieldValues', metadata: { path: ['anmeldungId'], equals: id } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: { id: true, createdAt: true, description: true, causer: personSelect },
      }),
      prisma.anmeldungNotiz.findMany({
        where: { anmeldungId: id },
        select: { id: true, createdAt: true, text: true, createdById: true, createdBy: personSelect },
      }),
    ])

    return [
      ...activities.map(({ causer, ...activity }) => ({
        ...activity,
        art: 'aenderung' as const,
        person: causer?.person ?? null,
      })),
      ...notizen.map(({ createdBy, createdById, ...notiz }) => ({
        ...notiz,
        art: 'notiz' as const,
        person: createdBy?.person ?? null,
        eigene: createdById === ctx.accountId,
      })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  },
})

export const anmeldungNotizCreateProcedure = defineProtectedMutateProcedure({
  key: 'notizCreate',
  recht: 'anmeldungen.bearbeiten',
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
    text: z.string().min(1).max(10_000),
  }),
  async handler({ ctx, input }) {
    const { id: anmeldungId } = await requireManagedAnmeldung(ctx, 'anmeldungen.bearbeiten', input.anmeldungId)
    return prisma.anmeldungNotiz.create({
      data: { anmeldungId, text: input.text, createdById: ctx.accountId },
      select: { id: true },
    })
  },
})

/** Löschen lassen sich nur eigene Notizen, solange man die Anmeldung noch verwaltet */
export const anmeldungNotizRemoveProcedure = defineProtectedMutateProcedure({
  key: 'notizRemove',
  recht: 'anmeldungen.bearbeiten',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input }) {
    const notiz = await prisma.anmeldungNotiz.findFirst({
      where: { id: input.id, createdById: ctx.accountId },
      select: { id: true, anmeldungId: true },
    })
    if (notiz === null) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }
    await requireManagedAnmeldung(ctx, 'anmeldungen.bearbeiten', notiz.anmeldungId)
    await prisma.anmeldungNotiz.delete({ where: { id: notiz.id } })
  },
})
