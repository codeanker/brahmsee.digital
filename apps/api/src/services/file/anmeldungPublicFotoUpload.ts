import { z } from 'zod'
import { definePublicMutateProcedure } from '../../types/defineProcedure.js'
import { fileCreateSchema, handleFileUpload } from './fileCreate.js'
import prisma from '../../prisma.js'
import { TRPCError } from '@trpc/server'

export const anmeldungPublicFotoUploadProcedure = definePublicMutateProcedure({
  key: 'anmeldungPublicFotoUpload',
  inputSchema: fileCreateSchema.extend({
    unterveranstaltungId: z.string().uuid(),
    anmeldungId: z.string().uuid(),
    accessToken: z.string().uuid(),
  }),
  handler: async ({ input: { unterveranstaltungId, anmeldungId, accessToken, mimetype, size } }) => {
    const anmeldung = await prisma.anmeldung.findFirst({
      where: {
        unterveranstaltungId,
        id: anmeldungId,
        accessToken,
      },
      select: { unterveranstaltung: { select: { veranstaltung: { select: { fotoAbfragen: true } } } } },
    })

    if (anmeldung === null) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
      })
    }
    if (!anmeldung.unterveranstaltung.veranstaltung.fotoAbfragen) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Für diese Veranstaltung brauchst du kein Foto.' })
    }

    return await handleFileUpload({ mimetype, size }, null)
  },
})
