import { CustomFieldPosition, CustomFieldType } from '@prisma/client'
import { z } from 'zod'

export const customFieldSchema = z
  .strictObject({
    name: z.string().min(1),
    description: z.string().nullable(),
    type: z.nativeEnum(CustomFieldType),
    required: z.boolean(),
    options: z.array(z.string()),
    /** Eigene Spalte bei den Angaben der Crew */
    crewSpalte: z.boolean().optional(),
    positions: z.nativeEnum(CustomFieldPosition).array().min(1),
  })
  .superRefine((values, ctx) => {
    const optionTypes = ['BASIC_DROPDOWN', 'BASIC_RADIO', 'BASIC_SELECT', 'BASIC_MULTI_SELECT'] as CustomFieldType[]
    if (optionTypes.includes(values.type) && values.options.length === 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Es muss mindestens eine Auswahlmöglichkeit angegeben werden',
      })
    }
  })
