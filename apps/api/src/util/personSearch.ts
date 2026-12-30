import type { Prisma } from '@prisma/client'
import z from 'zod'

/** Alter von und bis in ganzen Jahren, jede Grenze darf fehlen */
export const ageRangeSchema = z.tuple([
  z.number().int().min(0).max(130).nullable(),
  z.number().int().min(0).max(130).nullable(),
])

/**
 * Sucht Personen nach Namen. Jedes Wort muss vorkommen, damit auch „Vorname Nachname“ gefunden wird.
 */
export function personSearchWhere(search: string, options?: { email?: boolean }): Prisma.PersonWhereInput {
  const words = search.trim().split(/\s+/).filter(Boolean)
  return {
    AND: words.map((word) => {
      const contains = { contains: word, mode: 'insensitive' } as const
      return {
        OR: [
          { firstname: contains },
          { lastname: contains },
          ...(options?.email === true ? [{ email: contains }] : []),
        ],
      }
    }),
  }
}

/**
 * Geburtstage zu einer Altersspanne in ganzen Jahren, gerechnet auf den Stichtag.
 */
export function ageRangeToBirthday([min, max]: z.infer<typeof ageRangeSchema>, today = new Date()) {
  const yearsAgo = (years: number) =>
    new Date(Date.UTC(today.getFullYear() - years, today.getMonth(), today.getDate()))
  return {
    // Wer heute vor `min` Jahren geboren ist, ist gerade `min` geworden
    lte: min === null ? undefined : yearsAgo(min),
    // Wer heute vor `max + 1` Jahren geboren ist, ist schon `max + 1`
    gt: max === null ? undefined : yearsAgo(max + 1),
  }
}
