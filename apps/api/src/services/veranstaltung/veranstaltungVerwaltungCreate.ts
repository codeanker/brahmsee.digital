import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { getMahlzeitenMitAufbau } from './mahlzeiten.js'
import { mahlzeitTypenSchema, requireZeitraum, veranstaltungDataSchema } from './veranstaltung.schema.js'

export const veranstaltungVerwaltungCreateProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungCreate',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({
    data: veranstaltungDataSchema,
    mahlzeiten: mahlzeitTypenSchema.default(['FRUEHSTUECK', 'MITTAGESSEN', 'ABENDESSEN']),
    /** Kopiert Programm, Storno-Regeln, die Einstellung zum Foto und die gewählten Felder aus einer anderen Veranstaltung */
    vorlage: z
      .strictObject({
        veranstaltungId: z.string().uuid(),
        feldIds: z.array(z.string().uuid()),
      })
      .optional(),
  }),
  async handler({ ctx, input: { data, mahlzeiten, vorlage } }) {
    requireZeitraum(data)

    const quelle =
      vorlage &&
      (await prisma.veranstaltung.findUniqueOrThrow({
        where: { id: vorlage.veranstaltungId },
        include: {
          customFields: { where: { id: { in: vorlage.feldIds } } },
          programmPunkte: true,
          stornoStufen: true,
          crewAufgaben: true,
        },
      }))
    const versatz = quelle ? data.beginn.getTime() - quelle.beginn.getTime() : 0
    const verschoben = (date: Date) => new Date(date.getTime() + versatz)

    const veranstaltung = await prisma.veranstaltung.create({
      data: {
        ...data,
        fotoAbfragen: data.fotoAbfragen ?? quelle?.fotoAbfragen,
        mahlzeiten: { create: getMahlzeitenMitAufbau(data, mahlzeiten) },
        ...(quelle && {
          stornoBezug: quelle.stornoBezug,
          stornoEinheit: quelle.stornoEinheit,
          stornoNachBeginn: quelle.stornoNachBeginn,
          stornoErsatzpersonFrei: quelle.stornoErsatzpersonFrei,
          stornoTshirtVoll: quelle.stornoTshirtVoll,
          stornoBegruendung: quelle.stornoBegruendung,
          stornoStufen: { create: quelle.stornoStufen.map(({ tage, wert }) => ({ tage, wert })) },
          crewAufgaben: {
            create: quelle.crewAufgaben.map(({ name, beschreibung, position }) => ({ name, beschreibung, position })),
          },
          customFields: {
            create: quelle.customFields.map(
              ({ name, description, order, type, required, options, role, positions, crewSpalte }) => ({
                name,
                description,
                order,
                type,
                required,
                options,
                role,
                positions,
                crewSpalte,
              })
            ),
          },
          programmPunkte: {
            create: quelle.programmPunkte.map(({ name, description, location, responsible, startingAt, endingAt }) => ({
              name,
              description,
              location,
              responsible,
              startingAt: verschoben(startingAt),
              endingAt: verschoben(endingAt),
            })),
          },
        }),
      },
      select: {
        id: true,
      },
    })

    await logActivity({
      type: 'CREATE',
      description: data.entwurf ? 'Veranstaltung als Entwurf angelegt' : 'Veranstaltung angelegt',
      subjectType: 'veranstaltung',
      subjectId: veranstaltung.id,
      causerId: ctx.accountId,
    })
    return veranstaltung
  },
})
