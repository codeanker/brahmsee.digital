import { z } from 'zod'

const pflichtangabe = z.string().trim().min(1)

export const programDataSchema = z
  .strictObject({
    name: pflichtangabe,
    description: z.string(),
    location: pflichtangabe,
    responsible: pflichtangabe,
    startingAt: z.date(),
    endingAt: z.date(),
  })
  .refine(({ startingAt, endingAt }) => endingAt >= startingAt, {
    message: 'Das Ende darf nicht vor dem Beginn liegen.',
    path: ['endingAt'],
  })
