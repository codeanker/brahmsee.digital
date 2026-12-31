import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { deleteMeiliPerson } from '../../meilisearch/person.js'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { sendMail } from '../../util/mail.js'
import { findAccountByEmail, redeemEmailCode, sendEmailCode } from '../authentication/loginCode.js'

const emailSchema = z.string().trim().toLowerCase().email()

export const accountEmailCodeAnfordernProcedure = defineProtectedMutateProcedure({
  key: 'emailCodeAnfordern',
  roleIds: [Role.USER],
  inputSchema: z.strictObject({ email: emailSchema }),
  handler: ({ ctx, input }) => sendEmailCode(ctx.accountId, input.email),
})

export const accountEmailAendernProcedure = defineProtectedMutateProcedure({
  key: 'emailAendern',
  roleIds: [Role.USER],
  inputSchema: z.strictObject({ email: emailSchema, code: z.string().regex(/^\d{6}$/) }),
  async handler({ ctx, input: { email, code } }) {
    const bestaetigt = await redeemEmailCode(ctx.accountId, email, code)
    // Zwischen Anfordern und Einlösen kann jemand anders ein Konto mit der Adresse angelegt haben
    if (!bestaetigt || (await findAccountByEmail(email)) !== null) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Der Code stimmt nicht oder gilt nicht mehr. Fordere sonst einen neuen an.',
      })
    }

    const { email: bisher } = await prisma.account.findUniqueOrThrow({
      where: { id: ctx.accountId },
      select: { email: true },
    })
    await prisma.$transaction([
      prisma.account.update({ where: { id: ctx.accountId }, data: { email } }),
      // Nachrichten zu den eigenen Kindern gehen an die Adresse der Person, sie zieht deshalb mit um
      prisma.person.updateMany({
        where: {
          email: { equals: bisher, mode: 'insensitive' },
          OR: [
            { account: { id: ctx.accountId } },
            { verwaltetVonId: ctx.accountId },
            { anmeldungen: { some: { accountId: ctx.accountId } } },
          ],
        },
        data: { email },
      }),
    ])
    await logActivity({
      type: 'UPDATE',
      subjectType: 'account',
      subjectId: ctx.accountId,
      description: 'E-Mail-Adresse geändert',
      causerId: ctx.accountId,
    })
    await sendMail({
      to: bisher,
      subject: 'Deine E-Mail-Adresse wurde geändert',
      categories: ['account', 'email'],
      template: 'account-email-geaendert',
      variables: { name: 'zusammen', veranstaltung: 'brahmsee.digital', hostname: 'brahmsee.digital' },
    })
  },
})

/** Hinweise zum Programm lassen sich abbestellen. Was die eigene Anmeldung betrifft, kommt immer an. */
export const accountBenachrichtigungenProcedure = defineProtectedMutateProcedure({
  key: 'benachrichtigungen',
  roleIds: [Role.USER],
  inputSchema: z.strictObject({ aktiv: z.boolean() }),
  async handler({ ctx, input: { aktiv } }) {
    await prisma.account.update({ where: { id: ctx.accountId }, data: { benachrichtigungen: aktiv } })
  },
})

/**
 * Löscht das eigene Konto und die Personen, zu denen es keine Anmeldung gibt. Wer angemeldet ist oder war, bleibt der
 * Gliederung erhalten, sie braucht die Angaben für die Veranstaltung und die Abrechnung.
 */
export const accountLoeschenProcedure = defineProtectedMutateProcedure({
  key: 'loeschen',
  roleIds: [Role.USER],
  inputSchema: z.void(),
  async handler({ ctx }) {
    const personen = await prisma.person.findMany({
      where: {
        anmeldungen: { none: {} },
        OR: [{ account: { id: ctx.accountId } }, { verwaltetVonId: ctx.accountId }],
      },
      select: { id: true },
    })
    const ids = personen.map(({ id }) => id)
    await prisma.$transaction([
      prisma.account.delete({ where: { id: ctx.accountId } }),
      prisma.person.deleteMany({ where: { id: { in: ids } } }),
    ])
    await Promise.all(ids.map(deleteMeiliPerson))
    await logActivity({
      type: 'DELETE',
      subjectType: 'account',
      subjectId: ctx.accountId,
      description: 'Eigenes Konto gelöscht',
    })
  },
})
