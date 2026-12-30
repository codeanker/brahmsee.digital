import { z } from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'

import { customFieldSchema } from './schema/customField.schema.js'
import templates from './schema/templates.js'
import { TRPCError } from '@trpc/server'
import { requireVeranstaltung } from '../../util/zugriff.js'

export const customFieldsVeranstaltungCreate = defineProtectedMutateProcedure({
  key: 'veranstaltungCreate',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.discriminatedUnion('type', [
    z.strictObject({
      type: z.literal('new'),
      veranstaltungId: z.string().uuid(),
      data: customFieldSchema,
    }),
    z.strictObject({
      type: z.literal('fromTemplate'),
      veranstaltungId: z.string().uuid(),
      template: z.string(),
    }),
  ]),
  handler: ({ ctx, input }) => {
    requireVeranstaltung(ctx, 'einstellungen.bearbeiten', input.veranstaltungId)

    if (input.type === 'new') {
      return prisma.customField.create({
        data: {
          ...input.data,
          veranstaltungId: input.veranstaltungId,
        },
      })
    }

    const template = templates[input.template]
    if (template === undefined) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: `No template named ${input.template}`,
      })
    }

    return prisma.customField.create({
      data: {
        ...template,
        veranstaltung: {
          connect: {
            id: input.veranstaltungId,
          },
        },
      },
    })
  },
})
