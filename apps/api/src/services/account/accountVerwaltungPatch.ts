import { AccountStatus, Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { SYSTEM_ADMIN } from '../rolle/rolle.schema.js'
import { notiere } from '../rolle/vergib.js'
import { rolleOhneSystemAdmin } from './helpers/zugang.js'
import { sendMail } from '../../util/mail.js'
import { AccountStatusMapping } from '../../types/enums/mappings/AccountStatus.js'

export const accountVerwaltungPatchProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungPatch',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    data: z.strictObject({
      email: z.string().email(),
      systemAdmin: z.boolean(),
      status: z.nativeEnum(AccountStatus).optional(),
    }),
  }),
  async handler(options) {
    const { systemAdmin, ...data } = options.input.data
    const oldAccount = await prisma.account.findUniqueOrThrow({
      where: {
        id: options.input.id,
      },
      select: {
        status: true,
        role: true,
      },
    })

    const geaendert = systemAdmin !== (oldAccount.role === 'ADMIN')
    if (geaendert && options.input.id === options.ctx.accountId) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Deine eigenen Rollen ändert jemand anderes.' })
    }

    const account = await prisma.$transaction(async (tx) => {
      const account = await tx.account.update({
        where: {
          id: options.input.id,
        },
        data: {
          ...data,
          ...(geaendert
            ? systemAdmin
              ? { role: 'ADMIN', zugang: 'VERWALTUNG' }
              : await rolleOhneSystemAdmin(tx, options.input.id)
            : {}),
        },
        select: {
          id: true,
          status: true,
          email: true,
          role: true,
          person: {
            select: {
              firstname: true,
              lastname: true,
              gliederung: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      })

      return account
    })

    if (geaendert) {
      await notiere(
        systemAdmin ? 'CREATE' : 'DELETE',
        `Rolle „${SYSTEM_ADMIN}“ ${systemAdmin ? 'vergeben' : 'entzogen'}`,
        account.id,
        options.ctx.accountId
      )
    }

    if (oldAccount.status !== account.status) {
      await logActivity({
        type: 'UPDATE',
        description: `Account Status geändert auf ${account.status}`,
        subjectType: 'account',
        subjectId: account.id,
        causerId: options.ctx.accountId,
      })

      await sendMail({
        to: account.email,
        subject: `Account ${account.status}`,
        categories: ['account', 'status'],
        template: 'account-status-changed',
        variables: {
          name: `${account.person.firstname} ${account.person.lastname}`,
          gliederung: account.person.gliederung?.name ?? 'DLRG-Jugend',
          hostname: 'brahmsee.digital',
          veranstaltung: 'brahmsee.digital',
          status: AccountStatusMapping[account.status].human,
          isActive: account.status === AccountStatus.AKTIV,
        },
      })
    }

    return account
  },
})
