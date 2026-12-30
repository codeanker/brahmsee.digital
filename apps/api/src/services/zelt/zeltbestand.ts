import { ZeltZustand, type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'
import { heute, requirePlattform } from '../../util/zugriff.js'

const recht = 'stammdaten.bearbeiten'

/** Wert im Filter „Gehört“ für die Zelte ohne Gliederung */
const LANDESVERBAND = 'landesverband'

export const zeltTableProcedure = defineProtectedQueryProcedure({
  key: 'table',
  recht: 'stammdaten.ansehen',
  inputSchema: defineTableInput({
    filter: {
      search: z.string(),
      gehoert: z.array(z.string()),
      zelttyp: z.array(z.string()),
      zustand: z.array(z.nativeEnum(ZeltZustand)),
      einsatz: z.enum(['vorhanden', 'fehlt']),
    },
  }),
  async handler({ input: { filter, pagination } }) {
    const contains = { contains: filter?.search?.trim(), mode: 'insensitive' } as const
    const kuenftig = { veranstaltung: { ende: { gte: heute() } } }
    const und: Prisma.ZeltbestandWhereInput[] = []
    if (contains.contains) {
      und.push({
        OR: [
          { gliederung: { name: contains } },
          { zelttyp: { name: contains } },
          ...('landesverband'.includes(contains.contains.toLowerCase()) ? [{ gliederungId: null }] : []),
        ],
      })
    }
    if (filter?.gehoert?.length) {
      und.push({
        OR: [{ gliederungId: { in: filter.gehoert } }, ...(filter.gehoert.includes(LANDESVERBAND) ? [{ gliederungId: null }] : [])],
      })
    }
    if (filter?.zelttyp?.length) und.push({ zelttypId: { in: filter.zelttyp } })
    if (filter?.zustand?.length) und.push({ zustand: { in: filter.zustand } })
    if (filter?.einsatz) und.push({ einsaetze: { [filter.einsatz === 'vorhanden' ? 'some' : 'none']: kuenftig } })
    const where: Prisma.ZeltbestandWhereInput = { AND: und }

    // Der Landesverband hat keine Gliederung und steht vorn. Das kann die Datenbank nicht sortieren.
    const bestaende = await prisma.zeltbestand.findMany({
      where,
      select: {
        id: true,
        anzahl: true,
        zustand: true,
        mangel: true,
        gliederung: { select: { id: true, name: true } },
        zelttyp: true,
        einsaetze: {
          where: kuenftig,
          orderBy: { veranstaltung: { beginn: 'asc' } },
          take: 1,
          select: { anzahl: true, veranstaltung: { select: { name: true } } },
        },
      },
    })
    const { pageIndex, pageSize, pages } = calculatePagination(bestaende.length, pagination)
    const jeBesitzer = new Map<string | undefined, number>()
    for (const { gliederung, anzahl } of bestaende) {
      jeBesitzer.set(gliederung?.id, (jeBesitzer.get(gliederung?.id) ?? 0) + anzahl)
    }
    const data = bestaende
      .sort(
        (a, b) =>
          Number(a.gliederung !== null) - Number(b.gliederung !== null) ||
          (a.gliederung?.name ?? '').localeCompare(b.gliederung?.name ?? '', 'de') ||
          a.zelttyp.plaetze - b.zelttyp.plaetze ||
          a.id.localeCompare(b.id)
      )
      .slice(pageIndex * pageSize, (pageIndex + 1) * pageSize)
      .map(({ einsaetze, ...bestand }) => ({
        ...bestand,
        naechsterEinsatz: einsaetze[0] ?? null,
        /** Alle Zelte dieses Besitzers, auf die der Filter passt */
        besitzerAnzahl: jeBesitzer.get(bestand.gliederung?.id) ?? 0,
      }))
    return defineQueryResponse({ data, total: bestaende.length, pagination: { pageIndex, pageSize, pages } })
  },
})

/** Zahlen über der Tabelle, dazu die Auswahl für die Filter und die Summe je Besitzer */
export const zeltZahlenProcedure = defineProtectedQueryProcedure({
  key: 'zahlen',
  recht: 'stammdaten.ansehen',
  inputSchema: z.void(),
  async handler() {
    const [bestaende, naechste] = await Promise.all([
      prisma.zeltbestand.findMany({
        select: {
          anzahl: true,
          zustand: true,
          gliederung: { select: { id: true, name: true } },
          zelttyp: { select: { plaetze: true } },
        },
      }),
      prisma.veranstaltung.findFirst({
        where: { ende: { gte: heute() }, zelteinsaetze: { some: {} } },
        orderBy: { beginn: 'asc' },
        select: { name: true, zelteinsaetze: { select: { anzahl: true } } },
      }),
    ])
    const besitzer = new Map<string, { id: string; name: string; anzahl: number }>()
    for (const { anzahl, gliederung } of bestaende) {
      const { id, name } = gliederung ?? { id: LANDESVERBAND, name: 'Landesverband' }
      besitzer.set(id, { id, name, anzahl: (besitzer.get(id)?.anzahl ?? 0) + anzahl })
    }
    const summe = (werte: number[]) => werte.reduce((a, b) => a + b, 0)
    return {
      zelte: summe(bestaende.map(({ anzahl }) => anzahl)),
      schlafplaetze: summe(bestaende.map(({ anzahl, zelttyp }) => anzahl * zelttyp.plaetze)),
      defekt: summe(bestaende.map(({ anzahl, zustand }) => (zustand === 'DEFEKT' ? anzahl : 0))),
      naechsterEinsatz: naechste && { name: naechste.name, anzahl: summe(naechste.zelteinsaetze.map(({ anzahl }) => anzahl)) },
      besitzer: [...besitzer.values()].sort(
        (a, b) => Number(b.id === LANDESVERBAND) - Number(a.id === LANDESVERBAND) || a.name.localeCompare(b.name, 'de')
      ),
    }
  },
})

export const zeltGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  recht: 'stammdaten.ansehen',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ input: { id } }) {
    return prisma.zeltbestand.findUniqueOrThrow({
      where: { id },
      include: {
        gliederung: { select: { id: true, name: true } },
        zelttyp: true,
        einsaetze: {
          orderBy: { veranstaltung: { beginn: 'desc' } },
          take: 10,
          select: { id: true, anzahl: true, veranstaltung: { select: { name: true } } },
        },
      },
    })
  },
})

const text = z.string().trim().max(1000).nullable()

export const zeltSpeichernProcedure = defineProtectedMutateProcedure({
  key: 'speichern',
  recht,
  inputSchema: z.strictObject({
    id: z.string().uuid().optional(),
    data: z.strictObject({
      gliederungId: z.string().uuid().nullable(),
      zelttypId: z.string().uuid(),
      anzahl: z.number().int().min(1).max(1000),
      baujahr: z.number().int().min(1950).max(2100).nullable(),
      zustand: z.nativeEnum(ZeltZustand),
      mangel: text,
      lagerort: text,
      ansprechperson: text,
      bemerkung: text,
    }),
  }),
  async handler({ ctx, input: { id, data } }) {
    requirePlattform(ctx, recht)
    const werte = {
      ...data,
      mangel: data.zustand === 'DEFEKT' ? data.mangel || null : null,
      lagerort: data.lagerort || null,
      ansprechperson: data.ansprechperson || null,
      bemerkung: data.bemerkung || null,
    }
    if (id === undefined) return prisma.zeltbestand.create({ data: werte, select: { id: true } })

    return prisma.$transaction(async (tx) => {
      const { plaetze } = await tx.zelttyp.findUniqueOrThrow({ where: { id: data.zelttypId }, select: { plaetze: true } })
      await tx.schlafraum.updateMany({
        where: { zeltbestandId: id, unterkunft: { veranstaltung: { ende: { gte: heute() } } } },
        data: { plaetze },
      })
      return tx.zeltbestand.update({ where: { id }, data: werte, select: { id: true } })
    })
  },
})

export const zeltRemoveProcedure = defineProtectedMutateProcedure({
  key: 'remove',
  recht,
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input: { id } }) {
    requirePlattform(ctx, recht)
    const einsatz = await prisma.zelteinsatz.findFirst({
      where: { zeltbestandId: id, veranstaltung: { ende: { gte: heute() } } },
      select: { veranstaltung: { select: { name: true } } },
    })
    if (einsatz !== null) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: `Die Zelte sind noch für ${einsatz.veranstaltung.name} eingeplant.`,
      })
    }
    await prisma.zeltbestand.delete({ where: { id } })
  },
})
