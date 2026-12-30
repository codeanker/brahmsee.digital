import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { accessibleAnmeldungWhere, accessiblePersonWhere } from '../../util/accessScope.js'

const kontoSelect = { id: true, person: { select: { firstname: true, lastname: true } } } as const

/**
 * Anmeldungen einer Person und das Konto, über das sie verwaltet wird. Konten nennt die Antwort nur ADMIN.
 */
export const personBezugProcedure = defineProtectedQueryProcedure({
  key: 'bezug',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input: { id } }) {
    const person = await prisma.person.findFirst({
      where: { AND: [{ id }, accessiblePersonWhere(ctx, 'ansehen')] },
      select: { account: { select: kontoSelect } },
    })
    if (person === null) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }

    const anmeldungen = await prisma.anmeldung.findMany({
      where: { AND: [{ personId: id }, accessibleAnmeldungWhere(ctx, 'ansehen')] },
      orderBy: { unterveranstaltung: { veranstaltung: { beginn: 'desc' } } },
      select: {
        id: true,
        status: true,
        account: { select: kontoSelect },
        unterveranstaltung: {
          select: {
            id: true,
            gliederung: { select: { id: true, name: true } },
            veranstaltung: { select: { id: true, name: true, beginn: true } },
          },
        },
      },
    })

    const verwaltetVon = new Map(
      anmeldungen.flatMap(({ account }) => (account && account.id !== person.account?.id ? [[account.id, account]] : []))
    )
    const istAdmin = ctx.account.role === Role.ADMIN
    return {
      anmeldungen: anmeldungen.map(({ id, status, unterveranstaltung }) => ({ id, status, unterveranstaltung })),
      eigenesKonto: istAdmin ? person.account : null,
      verwaltetVon: istAdmin ? [...verwaltetVon.values()] : [],
    }
  },
})
