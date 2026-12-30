import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { hatRechtFuer, requireVeranstaltung, type Actor } from '../../util/zugriff.js'
import { darfVergeben } from './darfVergeben.js'
import { benachrichtige, notiere, vergib } from './vergib.js'

/** Vergaben einer früheren Veranstaltung, die der Account in der neuen auch vergeben darf */
async function uebernehmbar(actor: Actor, veranstaltungId: string) {
  requireVeranstaltung(actor, 'einstellungen.bearbeiten', veranstaltungId)
  const { beginn } = await prisma.veranstaltung.findUniqueOrThrow({
    where: { id: veranstaltungId },
    select: { beginn: true },
  })
  const quelle = await prisma.veranstaltung.findFirst({
    where: { beginn: { lt: beginn }, rollenvergaben: { some: { account: { status: 'AKTIV' } } } },
    orderBy: { beginn: 'desc' },
    select: {
      id: true,
      name: true,
      beginn: true,
      rollenvergaben: { where: { account: { status: 'AKTIV' } }, include: { rolle: true } },
    },
  })
  // Das Team einer Veranstaltung kennt nur, wer auch dort die Einstellungen sieht
  if (quelle === null || !hatRechtFuer(actor, 'einstellungen.ansehen', { veranstaltungId: quelle.id })) return null

  const vorhanden = await prisma.rollenvergabe.findMany({
    where: { veranstaltungId },
    select: { accountId: true, rolleId: true },
  })
  const vergaben = quelle.rollenvergaben.filter(
    ({ accountId, rolleId, rolle }) =>
      accountId !== actor.accountId &&
      darfVergeben(actor, rolle, { veranstaltungId }) &&
      !vorhanden.some((v) => v.accountId === accountId && v.rolleId === rolleId)
  )
  const { id, name } = quelle
  return { id, name, beginn: quelle.beginn, abstand: beginn.getTime() - quelle.beginn.getTime(), vergaben }
}

export const teamVorlageProcedure = defineProtectedQueryProcedure({
  key: 'teamVorlage',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({ veranstaltungId: z.string().uuid() }),
  async handler({ ctx, input }) {
    const quelle = await uebernehmbar(ctx, input.veranstaltungId)
    if (quelle === null || quelle.vergaben.length === 0) return null
    const { id, name, beginn, vergaben } = quelle
    return { id, name, beginn, personen: new Set(vergaben.map(({ accountId }) => accountId)).size }
  },
})

/** Übernimmt das Team der vorigen Veranstaltung. Befristungen wandern um den Abstand der beiden Termine mit. */
export const teamUebernehmenProcedure = defineProtectedMutateProcedure({
  key: 'teamUebernehmen',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({ veranstaltungId: z.string().uuid() }),
  async handler({ ctx, input: { veranstaltungId } }) {
    const quelle = await uebernehmbar(ctx, veranstaltungId)
    if (quelle === null) return { uebernommen: 0 }
    const verschiebe = (tag: Date | null) => tag && new Date(tag.getTime() + quelle.abstand)
    const vergaben = quelle.vergaben.map(({ accountId, rolle, von, bis }) => ({
      accountId,
      rolle,
      zeitraum: { von: verschiebe(von), bis: verschiebe(bis) },
    }))

    await prisma.$transaction(async (tx) => {
      for (const { accountId, rolle, zeitraum } of vergaben) {
        await vergib(tx, { accountId, rolleId: rolle.id, ziel: { veranstaltungId }, zeitraum, vonAccountId: ctx.accountId })
      }
    })
    const { name } = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId } })
    for (const { accountId, rolle, zeitraum } of vergaben) {
      await notiere('CREATE', `Rolle „${rolle.name}“ vergeben für ${name}`, accountId, ctx.accountId)
      await benachrichtige(accountId, rolle.name, name, zeitraum)
    }
    return { uebernommen: new Set(vergaben.map(({ accountId }) => accountId)).size }
  },
})
