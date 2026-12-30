import { z } from 'zod'

import { auswahlSchema } from './auswahl.js'

export const sheetQuerySchema = z
  .object({
    ...auswahlSchema.shape,
    mode: z.string().optional(),
    jwt: z.string(),
    veranstaltungId: z.string().uuid().optional(),
    unterveranstaltungId: z.string().uuid().optional(),
  })
  .refine((data) => !!data.veranstaltungId || !!data.unterveranstaltungId, {
    message: 'At least one of veranstaltungId or unterveranstaltungId must be provided',
  })
