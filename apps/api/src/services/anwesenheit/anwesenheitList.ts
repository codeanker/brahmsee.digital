import { AnmeldungStatus } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedAnmeldungWhere } from '../../util/accessScope.js'
import { sichtbareAngaben, verdeckeAngaben } from '../../util/angaben.js'

/**
 * Alle bestätigten Personen einer Veranstaltung mit ihrem Stand vor Ort, begrenzt auf die verwalteten Ausschreibungen.
 */
export const anwesenheitListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  recht: 'anwesenheit.ansehen',
  inputSchema: z.strictObject({ veranstaltungId: z.string().uuid() }),
  async handler({ ctx, input: { veranstaltungId } }) {
    const anmeldungen = await prisma.anmeldung.findMany({
      where: {
        AND: [
          managedAnmeldungWhere(ctx, 'anwesenheit.ansehen'),
          { status: AnmeldungStatus.BESTAETIGT, unterveranstaltung: { veranstaltungId } },
        ],
      },
      orderBy: [{ person: { lastname: 'asc' } }, { person: { firstname: 'asc' } }, { id: 'asc' }],
      select: {
        id: true,
        unterveranstaltung: {
          select: {
            type: true,
            veranstaltung: { select: { fotoAbfragen: true } },
             gliederung: { select: { id: true, name: true } },
          },
        },
        person: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            birthday: true,
            photoId: true,
            notfallkontakte: {
              orderBy: [{ istErziehungsberechtigt: 'desc' }, { id: 'asc' }],
              select: { id: true, firstname: true, lastname: true, telefon: true },
            },
          },
        },
        anwesenheit: {
          select: {
            daSeit: true,
            kommtGegen: true,
            abgehaktVon: { select: { person: { select: { firstname: true, lastname: true } } } },
          },
        },
      },
    })

    return anmeldungen.map(({ id, person, anwesenheit, unterveranstaltung: { type, gliederung, veranstaltung } }) => ({
      id,
      // Ohne das Recht auf Notfallkontakte bleibt die Liste leer
      person: verdeckeAngaben(
        veranstaltung.fotoAbfragen ? person : { ...person, photoId: null },
        sichtbareAngaben(ctx, { veranstaltungId, gliederungId: gliederung.id })
      ),
      // Die Crew steht zusammen, egal über welche Gliederung sie angemeldet ist
      gruppe: type === 'CREW' ? { id: 'CREW', name: 'CREW' } : gliederung,
      daSeit: anwesenheit?.daSeit ?? null,
      kommtGegen: anwesenheit?.kommtGegen ?? null,
      abgehaktVon: anwesenheit?.abgehaktVon
        ? `${anwesenheit.abgehaktVon.person.firstname} ${anwesenheit.abgehaktVon.person.lastname}`
        : null,
    }))
  },
})
