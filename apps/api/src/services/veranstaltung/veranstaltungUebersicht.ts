import { Essgewohnheit, NahrungsmittelIntoleranz, Role, type Prisma } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedAnmeldungWhere, managedUnterveranstaltungWhere } from '../../util/accessScope.js'
import { getSubjectNames } from '../activity/subjectNames.js'
import { fotoErinnerungText } from '../anmeldung/fotoErinnerungText.js'
import { landingDefaults } from '../unterveranstaltung/landingDefaults.js'
import { visibleVeranstaltungWhere } from './veranstaltung.schema.js'
import { geltungsbereich, hatRechtFuer } from '../../util/zugriff.js'

/**
 * Zahlen und Aufgaben für die Startseite einer Veranstaltung, begrenzt auf das, was der Account verwaltet.
 */
export const veranstaltungUebersichtProcedure = defineProtectedQueryProcedure({
  key: 'uebersicht',
  recht: '*',
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
  }),
  async handler({ ctx, input: { veranstaltungId } }) {
    await prisma.veranstaltung.findFirstOrThrow({
      where: { AND: [{ id: veranstaltungId }, visibleVeranstaltungWhere(ctx)] },
      select: { id: true },
    })
    const ganzeVeranstaltung = hatRechtFuer(ctx, 'anmeldungen.ansehen', { veranstaltungId })
    const gliederungIds = geltungsbereich(ctx, 'einstellungen.bearbeiten').gliederungIds

    const [{ fotoAbfragen }, ausschreibungen, anmeldungen, anfragen] = await Promise.all([
      prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId }, select: { fotoAbfragen: true } }),
      prisma.unterveranstaltung.findMany({
        where: { AND: [{ veranstaltungId }, managedUnterveranstaltungWhere(ctx, '*')] },
        select: {
          id: true,
          type: true,
          beschreibung: true,
          maxTeilnehmende: true,
          gliederung: { select: { name: true } },
          landingSettings: { select: { eventDetailsContent: true } },
        },
      }),
      prisma.anmeldung.findMany({
        where: { AND: [{ unterveranstaltung: { veranstaltungId } }, managedAnmeldungWhere(ctx, '*')] },
        select: {
          id: true,
          status: true,
          createdAt: true,
          unterveranstaltungId: true,
          person: {
            select: { photoId: true, essgewohnheit: true, nahrungsmittelIntoleranzen: true },
          },
        },
      }),
      prisma.gliederungToAccount.findMany({
        where: {
          confirmedByGliederung: false,
          gliederung: ctx.account.role === Role.ADMIN ? undefined : { id: { in: gliederungIds } },
        },
        select: { gliederung: { select: { name: true } } },
      }),
    ])

    const aktiv = anmeldungen.filter(({ status }) => status === 'OFFEN' || status === 'BESTAETIGT')
    const offen = aktiv.filter(({ status }) => status === 'OFFEN')
    const bestaetigt = aktiv.filter(({ status }) => status === 'BESTAETIGT')
    // Zahlen sieht jede Rolle, Namen nur, wer die Anmeldungen ansehen darf
    const mitNamen = await prisma.anmeldung.findMany({
      where: { AND: [{ unterveranstaltung: { veranstaltungId } }, managedAnmeldungWhere(ctx, 'anmeldungen.ansehen')] },
      select: { id: true, personId: true },
    })
    const anmeldungIds = mitNamen.map(({ id }) => id)

    const subjects: Prisma.ActivityWhereInput[] = [
      { subjectType: 'anmeldung', subjectId: { in: anmeldungIds } },
      { subjectType: 'person', subjectId: { in: mitNamen.map(({ personId }) => personId) } },
      { subjectType: 'unterveranstaltung', subjectId: { in: ausschreibungen.map(({ id }) => id) } },
    ]
    if (ganzeVeranstaltung) subjects.push({ subjectType: 'veranstaltung', subjectId: veranstaltungId })

    const [letzteErinnerung, zuletzt] = await Promise.all([
      prisma.activity.findFirst({
        where: { subjectType: 'anmeldung', subjectId: { in: anmeldungIds }, description: fotoErinnerungText },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      prisma.activity.findMany({
        where: { OR: subjects },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          createdAt: true,
          description: true,
          subjectType: true,
          subjectId: true,
          causer: { select: { person: { select: { firstname: true, lastname: true, photoId: true } } } },
        },
      }),
    ])
    const names = await getSubjectNames(zuletzt)

    return {
      plaetze: {
        bestaetigt: bestaetigt.length,
        offen: offen.length,
        aktiv: aktiv.length,
        /** `null`, wenn die Veranstaltung kein Foto abfragt */
        fotosFehlen: fotoAbfragen ? aktiv.filter(({ person }) => person.photoId === null).length : null,
        aeltesteOffene: offen.map(({ createdAt }) => createdAt).sort((a, b) => a.getTime() - b.getTime())[0] ?? null,
        letzteFotoErinnerung: letzteErinnerung?.createdAt ?? null,
      },
      ausschreibungen: ausschreibungen
        .map(({ landingSettings, gliederung, ...ausschreibung }) => ({
          ...ausschreibung,
          name: gliederung.name,
          bestaetigt: bestaetigt.filter((a) => a.unterveranstaltungId === ausschreibung.id).length,
          offen: offen.filter((a) => a.unterveranstaltungId === ausschreibung.id).length,
          ohneText: ['', landingDefaults.eventDetailsContent].includes(landingSettings?.eventDetailsContent ?? ''),
        }))
        .sort((a, b) => b.bestaetigt - a.bestaetigt || a.name.localeCompare(b.name, 'de')),
      zugriffsanfragen: {
        anzahl: anfragen.length,
        gliederungen: Array.from(new Set(anfragen.map(({ gliederung }) => gliederung.name))),
      },
      verpflegung: {
        essgewohnheiten: Object.values(Essgewohnheit).map((art) => ({
          art,
          anzahl: bestaetigt.filter(({ person }) => (person.essgewohnheit ?? 'OMNIVOR') === art).length,
        })),
        intoleranzen: Object.values(NahrungsmittelIntoleranz).map((art) => ({
          art,
          anzahl: bestaetigt.filter(({ person }) => person.nahrungsmittelIntoleranzen.includes(art)).length,
        })),
      },
      zuletzt: zuletzt.map(({ id, createdAt, description, subjectId, causer }) => ({
        id,
        createdAt,
        description,
        person: causer?.person ?? null,
        subjectName: (subjectId === null ? undefined : names.get(subjectId)?.name) ?? null,
      })),
    }
  },
})
