import { z } from 'zod'

import { CustomFieldPosition } from '@prisma/client'
import prisma from '../../prisma.js'
import { definePublicQueryProcedure } from '../../types/defineProcedure.js'

const baseFilter = z.strictObject({
  entity: z.enum(['veranstaltung', 'unterveranstaltung']),
  entityId: z.string().uuid(),
  position: z.nativeEnum(CustomFieldPosition).optional(),
})

export const customFieldsTable = definePublicQueryProcedure({
  key: 'list',
  inputSchema: baseFilter,
  async handler({ input: { entity, entityId, position } }) {
    if (entity === 'veranstaltung') {
      return await prisma.customField.findMany({
        orderBy: [{ order: { sort: 'asc', nulls: 'last' } }],
        where: {
          veranstaltungId: entityId,
          positions:
            position === undefined
              ? undefined
              : {
                  has: position,
                },
        },
      })
    } else if (entity === 'unterveranstaltung') {
      return await prisma.customField.findMany({
        orderBy: [
          {
            unterveranstaltungId: { sort: 'asc', nulls: 'first' },
          },
          {
            order: { sort: 'asc', nulls: 'last' },
          },
        ],
        where: {
          positions:
            position === undefined
              ? undefined
              : {
                  has: position,
                },
          OR: [
            {
              unterveranstaltungId: entityId,
            },
            {
              veranstaltung: {
                unterveranstaltungen: {
                  some: {
                    id: entityId,
                  },
                },
              },
            },
          ],
        },
      })
    }

    return []
  },
})
