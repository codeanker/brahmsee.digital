import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { accessiblePersonWhere } from '../../util/accessScope.js'
import { personSearchWhere } from '../../util/personSearch.js'
import { hatRechtFuer, requireVeranstaltung } from '../../util/zugriff.js'
import { ladeCrew, ladeCrewFelder } from './laden.js'

const inputSchema = z.strictObject({ veranstaltungId: z.string().uuid() })

/** Die ganze Planung der Crew. Alle Reiter rechnen mit denselben Daten. */
export const crewGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  recht: 'crew.ansehen',
  inputSchema,
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'crew.ansehen', veranstaltungId)
    const [{ personen, ...crew }, felder] = await Promise.all([ladeCrew(veranstaltungId), ladeCrewFelder(veranstaltungId)])
    const siehtRollen = hatRechtFuer(ctx, 'einstellungen.ansehen', { veranstaltungId })
    const vergibtRollen = hatRechtFuer(ctx, 'einstellungen.bearbeiten', { veranstaltungId })
    return {
      ...crew,
      felder,
      personen: personen.map(({ person: { account, email, ...person }, ...anmeldung }) => ({
        ...anmeldung,
        person: {
          ...person,
          /** Nur für das Vergeben einer Rolle, wenn es noch kein Konto gibt */
          email: vergibtRollen ? email : '',
          konto: account && {
            id: account.id,
            rollen: siehtRollen ? account.rollen.map(({ id, rolle }) => ({ vergabeId: id, ...rolle })) : [],
          },
        },
      })),
    }
  },
})

/** Personen, die sich zur Crew hinzufügen lassen. Gefunden werden nur solche, die der Account ohnehin sehen darf. */
export const crewPersonenProcedure = defineProtectedQueryProcedure({
  key: 'personen',
  recht: 'crew.bearbeiten',
  inputSchema: inputSchema.extend({ term: z.string().trim() }),
  async handler({ ctx, input: { veranstaltungId, term } }) {
    requireVeranstaltung(ctx, 'crew.bearbeiten', veranstaltungId)
    if (term.length < 2) return []
    const personen = await prisma.person.findMany({
      where: { AND: [accessiblePersonWhere(ctx, 'ansehen'), personSearchWhere(term)] },
      orderBy: [{ lastname: 'asc' }, { firstname: 'asc' }, { id: 'asc' }],
      take: 8,
      select: {
        id: true,
        firstname: true,
        lastname: true,
        gliederung: { select: { name: true } },
        anmeldungen: {
          where: { status: { in: ['OFFEN', 'BESTAETIGT'] }, unterveranstaltung: { veranstaltungId } },
          select: { id: true },
        },
      },
    })
    return personen.map(({ anmeldungen, gliederung, ...person }) => ({
      ...person,
      gliederung: gliederung?.name ?? null,
      angemeldet: anmeldungen.length > 0,
    }))
  },
})
