import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { hatRechtFuer, requireVeranstaltung, type Actor } from '../../util/zugriff.js'
import { berechneLauf } from '../abrechnung/laden.js'
import { bereichsnamen, sicherePosten } from './buchen.js'
import { ladeBereiche } from './laden.js'
import { rechneSchlafplatz } from './rechnen.js'

const inputSchema = z.strictObject({ veranstaltungId: z.string().uuid() })
export const centSchema = z.number().int().min(0).max(100_000_000)

/** Die jüngste frühere Veranstaltung mit einer Kalkulation, deren Finanzen der Account sehen darf */
async function findeVorige(actor: Actor, veranstaltungId: string) {
  const { beginn } = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId }, select: { beginn: true } })
  const fruehere = await prisma.veranstaltung.findMany({
    where: { beginn: { lt: beginn }, finanzplan: { isNot: null } },
    orderBy: { beginn: 'desc' },
    select: { id: true, name: true, beginn: true },
  })
  return fruehere.find(({ id }) => hatRechtFuer(actor, 'finanzen.ansehen', { veranstaltungId: id })) ?? null
}

/** Kalkulation, Plan und Ist einer Veranstaltung. Ohne Kalkulation ist `finanzplan` leer. */
export const finanzenGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  recht: 'finanzen.ansehen',
  inputSchema,
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'finanzen.ansehen', veranstaltungId)
    const [finanzplan, bereiche, zuPruefen, entwurf, vorige] = await Promise.all([
      prisma.finanzplan.findUnique({
        where: { veranstaltungId },
        select: {
          zahlende: true,
          helfende: true,
          naechte: true,
          beitrag: true,
          zuschuss: true,
          uebernommenAm: true,
          schlafplaetze: {
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
            select: { id: true, name: true, personen: true, preisProNacht: true, zahlend: true },
          },
        },
      }),
      ladeBereiche(veranstaltungId),
      prisma.finanzbuchung.count({ where: { veranstaltungId, stand: 'ZU_PRUEFEN' } }),
      prisma.abrechnungslauf.findFirst({ where: { veranstaltungId, stand: 'ENTWURF' }, select: { id: true, nummer: true } }),
      findeVorige(ctx, veranstaltungId),
    ])
    return {
      veranstaltungId,
      finanzplan,
      bereiche,
      vorige,
      /** Was noch nicht im Ist steht */
      offen: {
        zuPruefen,
        entwurf: entwurf && { ...entwurf, betrag: (await berechneLauf(veranstaltungId)).ergebnis },
      },
    }
  },
})

const notiere = (id: string, causerId: string, description: string) =>
  logActivity({ type: 'UPDATE', description, subjectType: 'veranstaltung', subjectId: id, causerId })

/** Legt die Kalkulation mit den üblichen Bereichen an oder übernimmt sie aus der vorigen Veranstaltung */
export const finanzenAnlegenProcedure = defineProtectedMutateProcedure({
  key: 'anlegen',
  recht: 'finanzen.bearbeiten',
  inputSchema: inputSchema.extend({ ausVoriger: z.boolean() }),
  async handler({ ctx, input: { veranstaltungId, ausVoriger } }) {
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', veranstaltungId)
    const { beginn, ende, teilnahmegebuehr } = await prisma.veranstaltung.findUniqueOrThrow({
      where: { id: veranstaltungId },
      select: { beginn: true, ende: true, teilnahmegebuehr: true },
    })
    const naechte = Math.max(0, Math.round((ende.getTime() - beginn.getTime()) / 86_400_000))
    const vorige = ausVoriger ? await findeVorige(ctx, veranstaltungId) : null
    if (ausVoriger && vorige === null) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Es gibt keine frühere Kalkulation.' })
    }
    const vorlage =
      vorige &&
      (await prisma.finanzplan.findUniqueOrThrow({
        where: { veranstaltungId: vorige.id },
        include: { schlafplaetze: true },
      }))
    const bereiche =
      vorige === null
        ? bereichsnamen.map((name) => ({ name, posten: [] }))
        : await prisma.finanzbereich.findMany({
            where: { veranstaltungId: vorige.id },
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
            include: { posten: { orderBy: [{ position: 'asc' }, { id: 'asc' }], include: { schlafplatz: true } } },
          })

    await prisma.$transaction(async (tx) => {
      const grundlage = {
        zahlende: vorlage?.zahlende ?? 0,
        helfende: vorlage?.helfende ?? 0,
        naechte,
        beitrag: teilnahmegebuehr,
        zuschuss: vorlage?.zuschuss ?? 0,
      }
      await tx.finanzplan.upsert({
        where: { veranstaltungId },
        create: { veranstaltungId, ...grundlage },
        update: grundlage,
      })
      if (vorlage) {
        await tx.kalkulationsschlafplatz.deleteMany({ where: { veranstaltungId } })
        await tx.kalkulationsschlafplatz.createMany({
          data: vorlage.schlafplaetze.map(({ name, personen, preisProNacht, zahlend, position }) => ({
            name,
            personen,
            preisProNacht,
            zahlend,
            position,
            veranstaltungId,
          })),
        })
      }
      for (const [position, { name, posten }] of bereiche.entries()) {
        const { id: bereichId } = await tx.finanzbereich.upsert({
          where: { veranstaltungId_name: { veranstaltungId, name } },
          create: { veranstaltungId, name, position },
          update: { position },
        })
        for (const [i, eintrag] of posten.entries()) {
          // Diese Posten entstehen beim Übernehmen in den Plan aus den Schlafplätzen
          if (eintrag.schlafplatz !== null) continue
          const { kalkAusgaben, kalkEinnahmen } = eintrag
          const vorhanden = await tx.finanzposten.findFirst({
            where: { veranstaltungId, OR: [{ bereichId, name: eintrag.name }, ...(eintrag.zweck ? [{ zweck: eintrag.zweck }] : [])] },
          })
          if (vorhanden) {
            await tx.finanzposten.update({ where: { id: vorhanden.id }, data: { kalkAusgaben, kalkEinnahmen, position: i } })
          } else {
            await tx.finanzposten.create({
              data: { bereichId, veranstaltungId, name: eintrag.name, zweck: eintrag.zweck, kalkAusgaben, kalkEinnahmen, position: i },
            })
          }
        }
      }
      for (const zweck of ['TEILNAHMEBEITRAEGE', 'TSHIRTS', 'TSHIRT_VERKAUF', 'KIOSK', 'REISEKOSTEN', 'KASSENDIFFERENZEN'] as const) {
        await sicherePosten(tx, veranstaltungId, zweck)
      }
    })
    await notiere(veranstaltungId, ctx.accountId, vorige ? `Kalkulation aus „${vorige.name}“ übernommen` : 'Kalkulation angelegt')
  },
})

const anzahl = z.number().int().min(0).max(100_000)

/** Grundlage und Schlafplätze der Kalkulation */
export const finanzenKalkulationPatchProcedure = defineProtectedMutateProcedure({
  key: 'kalkulationPatch',
  recht: 'finanzen.bearbeiten',
  inputSchema: inputSchema.extend({
    zahlende: anzahl,
    helfende: anzahl,
    naechte: z.number().int().min(0).max(366),
    beitrag: centSchema,
    zuschuss: centSchema,
    schlafplaetze: z
      .array(
        z.strictObject({
          id: z.string().uuid().optional(),
          name: z.string().trim().min(1).max(100),
          personen: anzahl,
          preisProNacht: centSchema,
          zahlend: z.boolean(),
        })
      )
      .max(50),
  }),
  async handler({ ctx, input: { veranstaltungId, schlafplaetze, ...daten } }) {
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', veranstaltungId)
    await prisma.$transaction(async (tx) => {
      await tx.finanzplan.update({ where: { veranstaltungId }, data: daten })
      const behalten = schlafplaetze.flatMap(({ id }) => id ?? [])
      await tx.kalkulationsschlafplatz.deleteMany({ where: { veranstaltungId, id: { notIn: behalten } } })
      for (const [position, { id, ...platz }] of schlafplaetze.entries()) {
        if (id) await tx.kalkulationsschlafplatz.update({ where: { id, veranstaltungId }, data: { ...platz, position } })
        else await tx.kalkulationsschlafplatz.create({ data: { ...platz, position, veranstaltungId } })
      }
    })
    await notiere(veranstaltungId, ctx.accountId, 'Kalkulation geändert')
  },
})

/** Verteilte Plätze in Häusern und Zelten als Vorschlag für die Schlafplätze. Preise bleiben, wie sie sind. */
export const finanzenSchlafplaetzeVorschlagProcedure = defineProtectedQueryProcedure({
  key: 'schlafplaetzeVorschlag',
  recht: 'finanzen.ansehen',
  inputSchema,
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'finanzen.ansehen', veranstaltungId)
    const belegungen = await prisma.belegung.findMany({
      where: { unterveranstaltung: { veranstaltungId } },
      select: {
        weiblich: true,
        maennlich: true,
        divers: true,
        schlafraum: { select: { art: true } },
        unterveranstaltung: { select: { type: true } },
      },
    })
    const zeilen = new Map<string, { name: string; personen: number; zahlend: boolean }>()
    for (const { weiblich, maennlich, divers, schlafraum, unterveranstaltung } of belegungen) {
      const zahlend = unterveranstaltung.type !== 'CREW'
      const name = `${schlafraum.art === 'ZELT' ? 'Zelte' : 'Häuser'}${zahlend ? '' : ', Helfende'}`
      const zeile = zeilen.get(name) ?? { name, personen: 0, zahlend }
      zeile.personen += weiblich + maennlich + divers
      zeilen.set(name, zeile)
    }
    return Array.from(zeilen.values()).sort((a, b) => Number(b.zahlend) - Number(a.zahlend) || a.name.localeCompare(b.name, 'de'))
  },
})

/** Übernimmt die Werte der Kalkulation als Plan. Der bisherige Plan ist danach überschrieben. */
export const finanzenUebernehmenProcedure = defineProtectedMutateProcedure({
  key: 'uebernehmen',
  recht: 'finanzen.kalkulation',
  inputSchema,
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'finanzen.kalkulation', veranstaltungId)
    await prisma.$transaction(async (tx) => {
      const finanzplan = await tx.finanzplan.findUniqueOrThrow({
        where: { veranstaltungId },
        include: { schlafplaetze: { orderBy: [{ position: 'asc' }, { id: 'asc' }] } },
      })
      const beitraege = await sicherePosten(tx, veranstaltungId, 'TEILNAHMEBEITRAEGE')
      const posten = await tx.finanzposten.findMany({ where: { veranstaltungId } })
      for (const { id, kalkAusgaben, kalkEinnahmen } of posten) {
        await tx.finanzposten.update({ where: { id }, data: { planAusgaben: kalkAusgaben, planEinnahmen: kalkEinnahmen } })
      }
      await tx.finanzposten.update({
        where: { id: beitraege.id },
        data: { planEinnahmen: finanzplan.zahlende * finanzplan.beitrag, position: 0 },
      })
      for (const [i, platz] of finanzplan.schlafplaetze.entries()) {
        const planAusgaben = rechneSchlafplatz(finanzplan, platz).kosten
        const name = platz.zahlend ? `${platz.name}, Teilnehmende` : platz.name
        const schluessel = { bereichId: beitraege.bereichId, name }
        const { id: postenId } = platz.postenId
          ? await tx.finanzposten.update({ where: { id: platz.postenId }, data: { name, planAusgaben } })
          : await tx.finanzposten.upsert({
              where: { bereichId_name: schluessel },
              create: { ...schluessel, veranstaltungId, planAusgaben, position: i + 1 },
              update: { planAusgaben },
            })
        await tx.kalkulationsschlafplatz.update({ where: { id: platz.id }, data: { postenId } })
      }
      await tx.finanzplan.update({ where: { veranstaltungId }, data: { uebernommenAm: new Date() } })
    })
    await notiere(veranstaltungId, ctx.accountId, 'Kalkulation in den Plan übernommen')
  },
})

/** Legt einen Posten an oder ändert ihn. Ein neuer Bereich entsteht mit seinem ersten Posten. */
export const finanzenPostenSpeichernProcedure = defineProtectedMutateProcedure({
  key: 'postenSpeichern',
  recht: 'finanzen.bearbeiten',
  inputSchema: inputSchema.extend({
    id: z.string().uuid().optional(),
    bereich: z.string().trim().min(1).max(100),
    name: z.string().trim().min(1).max(100),
    kalkAusgaben: centSchema,
    kalkEinnahmen: centSchema,
  }),
  async handler({ ctx, input: { veranstaltungId, id, bereich, name, ...werte } }) {
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', veranstaltungId)
    await prisma.$transaction(async (tx) => {
      const position = await tx.finanzbereich.count({ where: { veranstaltungId } })
      const { id: bereichId } = await tx.finanzbereich.upsert({
        where: { veranstaltungId_name: { veranstaltungId, name: bereich } },
        create: { veranstaltungId, name: bereich, position },
        update: {},
      })
      const doppelt = await tx.finanzposten.count({ where: { bereichId, name, id: { not: id } } })
      if (doppelt > 0) throw new TRPCError({ code: 'BAD_REQUEST', message: `Den Posten „${name}“ gibt es in ${bereich} schon.` })
      if (id) await tx.finanzposten.update({ where: { id, veranstaltungId }, data: { bereichId, name, ...werte } })
      else {
        const letzte = await tx.finanzposten.count({ where: { bereichId } })
        await tx.finanzposten.create({ data: { veranstaltungId, bereichId, name, ...werte, position: letzte } })
      }
    })
    await notiere(veranstaltungId, ctx.accountId, `Posten „${name}“ gespeichert`)
  },
})

/** Löscht einen Posten, auf den noch nichts gebucht ist */
export const finanzenPostenRemoveProcedure = defineProtectedMutateProcedure({
  key: 'postenRemove',
  recht: 'finanzen.bearbeiten',
  inputSchema: inputSchema.extend({ id: z.string().uuid() }),
  async handler({ ctx, input: { veranstaltungId, id } }) {
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', veranstaltungId)
    const { count } = await prisma.finanzposten.deleteMany({
      where: { id, veranstaltungId, zweck: null, buchungen: { none: {} } },
    })
    if (count === 0) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Auf diesen Posten ist schon gebucht oder ein Bereich braucht ihn.' })
    }
    await notiere(veranstaltungId, ctx.accountId, 'Posten gelöscht')
  },
})
