import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { dayjs } from '@codeanker/helpers'

import config from '../../config.js'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedAnmeldung } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { sendMail } from '../../util/mail.js'
import { requireVeranstaltung } from '../../util/zugriff.js'
import { requireEigeneLaufende } from '../anmeldung/eigeneAnmeldung.js'
import { ladeAngebot, requireGroesse } from './angebot.js'

const inputSchema = z.strictObject({
  anmeldungId: z.string().uuid(),
  /** `null` bestellt das T-Shirt ab */
  groesseId: z.string().uuid().nullable(),
})

async function aendereGroesse({ anmeldungId, groesseId }: z.infer<typeof inputSchema>, causerId: string) {
  const { tshirtBestellt, tshirtGroesseId, unterveranstaltung } = await prisma.anmeldung.findUniqueOrThrow({
    where: { id: anmeldungId },
    select: {
      tshirtBestellt: true,
      tshirtGroesseId: true,
      unterveranstaltung: { select: { veranstaltungId: true, type: true } },
    },
  })
  const angebot = await ladeAngebot(unterveranstaltung.veranstaltungId, unterveranstaltung.type)
  const fehlt = tshirtBestellt && tshirtGroesseId === null
  if (!angebot || !(angebot.offen || (fehlt && angebot.nachtragbar))) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Die T-Shirts sind schon bestellt.' })
  }
  requireGroesse(angebot, groesseId)
  await prisma.anmeldung.update({
    where: { id: anmeldungId },
    data: { tshirtBestellt: groesseId !== null, tshirtGroesseId: groesseId },
  })
  await logActivity({
    type: 'UPDATE',
    description: groesseId === null ? 'T-Shirt abbestellt' : 'T-Shirt-Größe geändert',
    subjectType: 'anmeldung',
    subjectId: anmeldungId,
    causerId,
  })
}

export const tshirtEigenePatchProcedure = defineProtectedMutateProcedure({
  key: 'eigenePatch',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema,
  async handler({ ctx, input }) {
    await requireEigeneLaufende(ctx, input.anmeldungId)
    await aendereGroesse(input, ctx.accountId)
  },
})

export const tshirtAnmeldungPatchProcedure = defineProtectedMutateProcedure({
  key: 'anmeldungPatch',
  recht: 'anmeldungen.bearbeiten',
  inputSchema,
  async handler({ ctx, input }) {
    await requireManagedAnmeldung(ctx, 'anmeldungen.bearbeiten', input.anmeldungId)
    await aendereGroesse(input, ctx.accountId)
  },
})

const nachfrageText = 'Nach der T-Shirt-Größe gefragt'

/** Fragt per E-Mail nach fehlenden Größen, je Anmeldung höchstens einmal in 24 Stunden */
export const tshirtNachfragenProcedure = defineProtectedMutateProcedure({
  key: 'nachfragen',
  recht: 'tshirts.bearbeiten',
  inputSchema: z.strictObject({ veranstaltungId: z.string().uuid() }),
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'tshirts.bearbeiten', veranstaltungId)
    const angebot = await ladeAngebot(veranstaltungId, 'GLIEDERUNG')
    if (!angebot?.nachtragbar) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Die T-Shirts sind schon bestellt.' })
    }
    const anmeldungen = await prisma.anmeldung.findMany({
      where: {
        status: 'BESTAETIGT',
        tshirtBestellt: true,
        tshirtGroesseId: null,
        unterveranstaltung: { veranstaltungId },
      },
      select: {
        id: true,
        person: { select: { firstname: true, lastname: true, email: true } },
        unterveranstaltung: {
          select: {
            gliederung: { select: { name: true } },
            veranstaltung: { select: { name: true, hostname: { select: { hostname: true } } } },
          },
        },
      },
    })
    const gefragt = await prisma.activity.findMany({
      where: {
        subjectType: 'anmeldung',
        subjectId: { in: anmeldungen.map(({ id }) => id) },
        type: 'EMAIL',
        description: nachfrageText,
        createdAt: { gte: dayjs().subtract(24, 'hours').toDate() },
      },
      select: { subjectId: true },
    })
    let verschickt = 0
    for (const { id, person, unterveranstaltung } of anmeldungen) {
      if (gefragt.some(({ subjectId }) => subjectId === id)) continue
      const { veranstaltung, gliederung } = unterveranstaltung
      const mail = await sendMail({
        to: person.email,
        subject: `T-Shirt-Größe für ${veranstaltung.name} fehlt noch`,
        categories: ['anmeldung', 'tshirt'],
        template: 'tshirt-groesse',
        variables: {
          name: `${person.firstname} ${person.lastname}`,
          vorname: person.firstname,
          gliederung: gliederung.name,
          veranstaltung: veranstaltung.name,
          hostname: veranstaltung.hostname?.hostname ?? 'brahmsee.digital',
          ticketUrl: `${config.clientUrl}/tickets/${id}`,
        },
      })
      if (mail === undefined) continue
      verschickt++
      await logActivity({
        type: 'EMAIL',
        description: nachfrageText,
        subjectType: 'anmeldung',
        subjectId: id,
        causerId: ctx.accountId,
      })
    }
    return { verschickt, ausgelassen: anmeldungen.length - verschickt }
  },
})
