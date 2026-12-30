import { dayjs } from '@codeanker/helpers'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { sendMail } from '../../util/mail.js'
import { bestaetigterZugriff, requireVeranstaltung } from '../../util/zugriff.js'
import { belegteZelte, freieZelte } from '../zelt/verfuegbar.js'

/** Der Zeltbestand aus Sicht einer Veranstaltung: was frei ist, was eingeplant ist und was schon steht */
export const veranstaltungZelteProcedure = defineProtectedQueryProcedure({
  key: 'zelte',
  recht: 'unterbringung.ansehen',
  inputSchema: z.strictObject({ veranstaltungId: z.string().uuid() }),
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'unterbringung.ansehen', veranstaltungId)
    const [bestaende, frei, aufgestellt] = await Promise.all([
      prisma.zeltbestand.findMany({
        where: { OR: [{ zustand: 'EINSATZBEREIT' }, { einsaetze: { some: { veranstaltungId } } }] },
        select: {
          id: true,
          lagerort: true,
          ansprechperson: true,
          gliederung: { select: { name: true } },
          zelttyp: true,
          einsaetze: { where: { veranstaltungId }, select: { anzahl: true } },
        },
      }),
      freieZelte(veranstaltungId),
      belegteZelte(prisma, veranstaltungId),
    ])
    return bestaende
      .map(({ id, lagerort, ansprechperson, gliederung, zelttyp, einsaetze }) => ({
        id,
        lagerort,
        ansprechperson,
        gehoert: gliederung?.name ?? 'Landesverband',
        landesverband: gliederung === null,
        typ: zelttyp.name,
        plaetze: zelttyp.plaetze,
        flaeche: zelttyp.flaeche,
        gewicht: zelttyp.gewicht,
        verfuegbar: frei.get(id) ?? 0,
        eingeplant: einsaetze[0]?.anzahl ?? 0,
        aufgestellt: aufgestellt.get(id) ?? 0,
      }))
      .sort(
        (a, b) =>
          Number(b.landesverband) - Number(a.landesverband) ||
          a.gehoert.localeCompare(b.gehoert, 'de') ||
          a.plaetze - b.plaetze ||
          a.typ.localeCompare(b.typ, 'de')
      )
  },
})

/** Legt fest, wie viele Zelte die Veranstaltung aus dem Bestand braucht, und bittet auf Wunsch die Gliederungen darum */
export const zelteEinplanenProcedure = defineProtectedMutateProcedure({
  key: 'zelteEinplanen',
  recht: 'unterbringung.bearbeiten',
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    zelte: z.array(z.strictObject({ id: z.string().uuid(), anzahl: z.number().int().min(0).max(1000) })).max(500),
    benachrichtigen: z.boolean(),
  }),
  async handler({ ctx, input: { veranstaltungId, zelte, benachrichtigen } }) {
    requireVeranstaltung(ctx, 'unterbringung.bearbeiten', veranstaltungId)
    const frei = await freieZelte(veranstaltungId)

    const mehr = await prisma.$transaction(async (tx) => {
      const [vorher, aufgestellt] = await Promise.all([
        tx.zelteinsatz.findMany({ where: { veranstaltungId } }),
        belegteZelte(tx, veranstaltungId),
      ])
      const geaendert: string[] = []
      for (const { id: zeltbestandId, anzahl } of zelte) {
        const bisher = vorher.find((einsatz) => einsatz.zeltbestandId === zeltbestandId)?.anzahl ?? 0
        if (anzahl === bisher) continue
        if (anzahl > bisher && anzahl > (frei.get(zeltbestandId) ?? 0)) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'So viele Zelte sind in diesem Zeitraum nicht verfügbar.' })
        }
        if (anzahl < (aufgestellt.get(zeltbestandId) ?? 0)) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Einige dieser Zelte stehen schon auf einem Zeltplatz. Entferne sie dort zuerst.',
          })
        }
        if (anzahl === 0) {
          await tx.zelteinsatz.deleteMany({ where: { veranstaltungId, zeltbestandId } })
        } else {
          await tx.zelteinsatz.upsert({
            where: { veranstaltungId_zeltbestandId: { veranstaltungId, zeltbestandId } },
            create: { veranstaltungId, zeltbestandId, anzahl },
            update: { anzahl },
          })
        }
        if (anzahl > bisher) geaendert.push(zeltbestandId)
      }
      return geaendert
    })

    if (!benachrichtigen || mehr.length === 0) return { angefragt: 0 }
    return { angefragt: await bitteUmZelte(veranstaltungId, mehr, ctx.accountId) }
  },
})

/** Schreibt den Gliederungen, von denen jetzt mehr Zelte gebraucht werden. Genannt wird ihre ganze Anzahl. */
async function bitteUmZelte(veranstaltungId: string, bestandIds: string[], causerId: string) {
  const [veranstaltung, absender, einsaetze] = await Promise.all([
    prisma.veranstaltung.findUniqueOrThrow({
      where: { id: veranstaltungId },
      select: { name: true, beginn: true, ende: true, hostname: { select: { hostname: true } } },
    }),
    prisma.account.findUniqueOrThrow({
      where: { id: causerId },
      select: { email: true, person: { select: { firstname: true, lastname: true } } },
    }),
    prisma.zelteinsatz.findMany({
      where: { veranstaltungId, zeltbestand: { gliederung: { zelte: { some: { id: { in: bestandIds } } } } } },
      select: {
        anzahl: true,
        zeltbestand: {
          select: {
            lagerort: true,
            zelttyp: { select: { name: true } },
            gliederung: {
              select: {
                id: true,
                name: true,
                GliederungToAccount: {
                  where: { ...bestaetigterZugriff, account: { status: 'AKTIV' } },
                  select: { account: { select: { email: true } } },
                },
              },
            },
          },
        },
      },
    }),
  ])

  const gliederungen = new Map(einsaetze.flatMap(({ zeltbestand: { gliederung } }) => (gliederung ? [[gliederung.id, gliederung]] : [])))
  let angefragt = 0
  for (const { id, name, GliederungToAccount } of gliederungen.values()) {
    if (GliederungToAccount.length === 0) continue
    const kontakt = `${absender.person.firstname} ${absender.person.lastname}`
    await sendMail({
      to: GliederungToAccount.map(({ account }) => account.email),
      subject: `Zelte für ${veranstaltung.name}`,
      categories: ['zelte'],
      template: 'zelte-anfrage',
      variables: {
        name,
        gliederung: name,
        veranstaltung: veranstaltung.name,
        hostname: veranstaltung.hostname?.hostname ?? 'brahmsee.digital',
        zeitraum: `${dayjs(veranstaltung.beginn).format('DD.MM.')} bis ${dayjs(veranstaltung.ende).format('DD.MM.YYYY')}`,
        zelte: einsaetze
          .filter(({ zeltbestand }) => zeltbestand.gliederung?.id === id)
          .map(({ anzahl, zeltbestand }) => ({ anzahl, typ: zeltbestand.zelttyp.name, lagerort: zeltbestand.lagerort })),
        kontakt,
        kontaktEmail: absender.email,
      },
    })
    angefragt++
  }
  if (angefragt > 0) {
    await logActivity({
      type: 'EMAIL',
      description: `${angefragt} Gliederungen um Zelte gebeten`,
      subjectType: 'veranstaltung',
      subjectId: veranstaltungId,
      causerId,
    })
  }
  return angefragt
}
