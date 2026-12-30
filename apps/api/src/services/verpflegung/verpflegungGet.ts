import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { visibleVeranstaltungWhere } from '../veranstaltung/veranstaltung.schema.js'
import { ladeVerpflegung } from './laden.js'

/** Mengen, Essensorte und Schichten. Gliederungen bekommen nur ihre eigenen Zahlen. */
export const verpflegungGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  recht: 'verpflegung.ansehen',
  inputSchema: z.strictObject({ veranstaltungId: z.string().uuid() }),
  async handler({ ctx, input: { veranstaltungId } }) {
    await prisma.veranstaltung.findFirstOrThrow({
      where: { AND: [{ id: veranstaltungId }, visibleVeranstaltungWhere(ctx)] },
      select: { id: true },
    })
    return ladeVerpflegung(ctx, veranstaltungId)
  },
})
