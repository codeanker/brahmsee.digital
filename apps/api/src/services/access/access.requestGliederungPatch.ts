import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { ROLLE_GLIEDERUNG_ADMIN } from '../../rechte.js'
import { requireDarfVergeben } from '../rolle/darfVergeben.js'
import { anfragenWhere } from './anfragenWhere.js'
import { giveVerwaltungszugang, removeVerwaltungszugang } from '../account/helpers/zugang.js'
import { sendAccessDecision } from './helpers.js'

export const requestGliederungAdminDecideProcedure = defineProtectedMutateProcedure({
  key: 'requestGliederungAdminDecide',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({
    requestId: z.number().int(),
    decision: z.boolean(),
    /** Rolle, die mit der Bestätigung gilt */
    rolleId: z.string().uuid().default(ROLLE_GLIEDERUNG_ADMIN),
  }),
  handler: async ({ ctx, input: { requestId, decision, rolleId } }) => {
    const request = await prisma.gliederungToAccount.findUnique({
      where: {
        id: requestId,
        AND: anfragenWhere(ctx),
      },
      select: {
        id: true,
        accountId: true,
        confirmedByGliederung: true,
        rolle: true,
        account: {
          select: {
            status: true,
            email: true,
            person: {
              select: {
                firstname: true,
                lastname: true,
              },
            },
          },
        },
        gliederung: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })
    if (request === null) {
      throw new TRPCError({
        code: 'NOT_FOUND',
      })
    }

    const rolle = await prisma.rolle.findUniqueOrThrow({ where: { id: rolleId } })
    const ziel = { gliederungId: request.gliederung.id }
    if (decision) requireDarfVergeben(ctx, rolle, ziel)
    // Einen bestätigten Zugriff entzieht nur, wer die Rolle auch vergeben darf
    if (request.confirmedByGliederung) requireDarfVergeben(ctx, request.rolle, ziel)

    if (!decision) {
      await prisma.$transaction(async (tx) => {
        await tx.gliederungToAccount.delete({
          where: {
            id: requestId,
          },
        })
        // Wer noch eine andere Gliederung verwaltet, behält die Rolle
        await removeVerwaltungszugang(tx, request.accountId)
      })

      await logActivity({
        type: 'DELETE',
        subjectType: 'gliederungtoaccount',
        subjectId: `${request.id}`,
        description: `Eine Zugriffsanfrage auf die Gliederung ${request.gliederung.name} wurde abgelehnt.`,
        causerId: ctx.accountId,
      })
    } else {
      await prisma.$transaction(async (tx) => {
        await tx.gliederungToAccount.update({
          where: {
            id: requestId,
          },
          data: {
            rolleId,
            confirmByGliederungToken: null,
            confirmedByGliederung: true,
            confirmedAt: new Date(),
          },
        })
        await giveVerwaltungszugang(tx, request.accountId)
      })

      await logActivity({
        type: 'UPDATE',
        subjectType: 'account',
        subjectId: request.accountId,
        description: `Account ${request.account.email} hat jetzt die Rolle „${rolle.name}“ in der Gliederung ${request.gliederung.name}`,
        causerId: ctx.accountId,
      })
    }

    await sendAccessDecision(request.accountId, request.gliederung.name, decision)

    return decision
  },
})
