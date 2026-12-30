import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { geltungsbereich } from '../../util/zugriff.js'
import { TRPCError } from '@trpc/server'

export const systemHostnamesGetProcedure = defineProtectedQueryProcedure({
  key: 'hostnamesGet',
  recht: 'einstellungen.ansehen',
  inputSchema: z.strictObject({}),
  async handler({ ctx }) {
    // Gliederungen bekommen die Adresse mit ihrer Ausschreibung
    const { plattform, veranstaltungIds } = geltungsbereich(ctx, 'einstellungen.ansehen')
    if (!plattform && veranstaltungIds.length === 0) throw new TRPCError({ code: 'FORBIDDEN' })

    return await prisma.hostname.findMany({
      orderBy: {
        hostname: 'asc',
      },
    })
  },
})
