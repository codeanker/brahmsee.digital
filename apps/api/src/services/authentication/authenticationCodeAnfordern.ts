import { z } from 'zod'

import { logger } from '../../logger.js'
import { definePublicMutateProcedure } from '../../types/defineProcedure.js'

import { sendLoginCode } from './loginCode.js'

export const authenticationCodeAnfordernProcedure = definePublicMutateProcedure({
  key: 'codeAnfordern',
  inputSchema: z.strictObject({ email: z.string().trim().email() }),
  handler: ({ input }) => {
    // Nicht abwarten: Sonst verrät die Dauer der Antwort, ob es die Adresse gibt
    sendLoginCode(input.email).catch((error) => logger.error('Der Code für den Login wurde nicht verschickt', error))
  },
})
