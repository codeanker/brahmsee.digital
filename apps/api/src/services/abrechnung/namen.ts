import type { LaufAenderung } from '@prisma/client'

/** Was sich mit dem Lauf für eine Person ändert */
export const laufAenderungNamen: Record<LaufAenderung, string> = {
  ANMELDUNG: 'Anmeldung',
  NACHMELDUNG: 'Nachmeldung',
  ABMELDUNG: 'Abmeldung',
  KORREKTUR: 'Korrektur',
}
