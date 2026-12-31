import type { Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import dayjs from 'dayjs'
import { z } from 'zod'

import { randomUUID } from 'node:crypto'
import prisma from '../../prisma.js'
import { customFieldValuesCreateMany, defineCustomFieldValues, requireAntworten } from '../../types/defineCustomFieldValues.js'
import { definePublicMutateProcedure } from '../../types/defineProcedure.js'
import { kontoAusAnmeldung } from '../account/helpers/kontoAusAnmeldung.js'
import { findAccountByEmail } from '../authentication/loginCode.js'
import { sendeZurAnmeldung } from '../email/automatisch.js'
import { seiten } from '../email/werte.js'
import { requireVerpflegungOfVeranstaltung, volleTeilnahme } from './verpflegung.js'
import { eigenePersonWhere, fragenWhere, requireFieldsOfUnterveranstaltung } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { getPersonCreateData, personSchema } from '../person/schema/person.schema.js'
import { tshirtAusAnmeldung } from '../tshirt/angebot.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { updateMeiliPerson } from '../../meilisearch/person.js'

export const inputSchema = z.strictObject({
  token: z.string().optional(),
  data: personSchema.omit({ photoId: true }).extend({
    /** Eine Person aus dem Profil. Nur mit Login, ihre Angaben werden dabei aufgefrischt. */
    personId: z.string().uuid().optional(),
    unterveranstaltungId: z.string().uuid(),
    mahlzeitenIds: z.array(z.string().uuid()).optional(),
    uebernachtungsTage: z.array(tagSchema).optional(),
    /** Nur bei der Crew: erster und letzter Tag vor Ort */
    anreise: tagSchema.optional(),
    abreise: tagSchema.optional(),
    ankunft: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    unterkunftWunsch: z.string().trim().max(500).optional(),
    /** Ohne Größe kommt die Person ohne T-Shirt. Pflicht, solange sich T-Shirts bestellen lassen. */
    tshirt: z.strictObject({ groesseId: z.string().uuid().nullable() }).optional(),
    email: z.string().email(),
    comment: z.string().optional(),
  }),
  customFieldValues: defineCustomFieldValues(),
})

/** Wie die Anmeldung ins Konto kommt. Mit Login ist sie schon dort. */
function kontohinweis(email: string, mitKonto: boolean, code: string | null) {
  if (code !== null) {
    return {
      text: `Zu deiner E-Mail-Adresse gehört schon ein Konto. Damit die Anmeldung dort erscheint, melde dich an und gib diesen Code ein: ${code}`,
      link: seiten.zuordnen,
      linkText: 'Anmeldung zuordnen',
    }
  }
  if (!mitKonto) return undefined
  return {
    text: `Status, Ticket und Programm findest du jederzeit in deinem Konto. Melde dich mit ${email} an, du bekommst dann einen Code per E-Mail.`,
    link: seiten.login,
    linkText: 'Zum Login',
  }
}

/** Bricht ab, wenn eine Pflichtfrage der öffentlichen Anmeldung ohne Antwort ist */
async function requirePflichtfelder(
  unterveranstaltungId: string,
  antworten: z.infer<typeof inputSchema>['customFieldValues']
) {
  const beantwortet = antworten
    .filter(({ value }) => value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0))
    .map(({ fieldId }) => fieldId)
  const fehlt = await prisma.customField.findFirst({
    where: {
      required: true,
      positions: { has: 'PUBLIC_ANMELDUNG' },
      id: { notIn: beantwortet },
      ...fragenWhere(unterveranstaltungId),
    },
    select: { name: true },
  })
  if (fehlt !== null) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: `Die Frage „${fehlt.name}“ ist noch offen.` })
  }
}

/** Bricht ab, wenn die Person nicht zum Konto gehört oder schon für die Veranstaltung angemeldet ist */
async function requireAnmeldbarePerson(accountId: string | undefined, personId: string, veranstaltungId: string) {
  const person =
    accountId === undefined
      ? null
      : await prisma.person.findFirst({
          where: { AND: [{ id: personId }, eigenePersonWhere(accountId)] },
          select: {
            firstname: true,
            anmeldungen: {
              where: { status: { in: ['OFFEN', 'BESTAETIGT'] }, unterveranstaltung: { veranstaltungId } },
              select: { id: true },
            },
          },
        })
  if (person === null) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  if (person.anmeldungen.length > 0) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: `${person.firstname} ist schon angemeldet.` })
  }
}

export const anmeldungPublicCreateProcedure = definePublicMutateProcedure({
  key: 'publicCreate',
  inputSchema,
  handler: async ({ ctx, input }) => {
    const unterveranstaltung = await prisma.unterveranstaltung.findUniqueOrThrow({
      where: {
        id: input.data.unterveranstaltungId,
        veranstaltung: { entwurf: false },
      },
      select: {
        id: true,
        type: true,
        veroeffentlicht: true,
        meldebeginn: true,
        meldeschluss: true,
        maxTeilnehmende: true,
        veranstaltung: {
          select: {
            id: true,
            name: true,
            hostname: {
              select: {
                hostname: true,
              },
            },
            maxTeilnehmende: true,
            unterveranstaltungen: {
              select: {
                _count: {
                  select: {
                    Anmeldung: {
                      where: {
                        status: 'BESTAETIGT',
                      },
                    },
                  },
                },
              },
            },
          },
        },
        gliederung: {
          select: {
            name: true,
          },
        },
        _count: {
          select: {
            Anmeldung: {
              where: {
                status: 'BESTAETIGT',
              },
            },
          },
        },
      },
    })

    const felder = await requireFieldsOfUnterveranstaltung(
      unterveranstaltung.id,
      input.customFieldValues.map(({ fieldId }) => fieldId)
    )

    requireAntworten(felder, input.customFieldValues)
    await requirePflichtfelder(unterveranstaltung.id, input.customFieldValues)

    const { type } = unterveranstaltung
    const veranstaltungId = unterveranstaltung.veranstaltung.id
    await requireVerpflegungOfVeranstaltung({ veranstaltungId, type }, input.data)
    if (type === 'CREW' && (!input.data.anreise || !input.data.abreise)) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Trage ein, von wann bis wann du da bist.' })
    }
    const tshirt = await tshirtAusAnmeldung({ veranstaltungId, type }, input.data.tshirt)

    const anmeldeLink = input.token
      ? await prisma.anmeldungLink.findFirst({
          where: {
            accessToken: input.token,
            unterveranstaltungId: unterveranstaltung.id,
            usedAt: null,
          },
          select: {
            id: true,
          },
        })
      : null

    // skip validations if a valid bypass link is being used
    if (anmeldeLink === null) {
      if (!unterveranstaltung.veroeffentlicht) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Diese Ausschreibung ist noch nicht veröffentlicht' })
      }
      if (dayjs().isBefore(unterveranstaltung.meldebeginn)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Die Anmeldung hat noch nicht begonnen',
        })
      }
      if (dayjs().isAfter(unterveranstaltung.meldeschluss)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Meldeschluss erreicht',
        })
      }

      const activeAnmeldungenGlobal = unterveranstaltung.veranstaltung.unterveranstaltungen.reduce(
        (prev, curr) => prev + curr._count.Anmeldung,
        0
      )
      if (
        activeAnmeldungenGlobal >= unterveranstaltung.veranstaltung.maxTeilnehmende ||
        unterveranstaltung._count.Anmeldung >= unterveranstaltung.veranstaltung.maxTeilnehmende ||
        unterveranstaltung._count.Anmeldung >= unterveranstaltung.maxTeilnehmende
      ) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Maximale Anzahl an Anmeldungen ist bereits erreicht!',
        })
      }
    }

    const { personId } = input.data
    if (personId !== undefined) {
      await requireAnmeldbarePerson(ctx.accountId, personId, unterveranstaltung.veranstaltung.id)
    }
    const personData = await getPersonCreateData(input.data)
    const select = {
      id: true,
      firstname: true,
      lastname: true,
      birthday: true,
      email: true,
      gliederung: {
        select: {
          id: true,
          name: true,
        },
      },
    } satisfies Prisma.PersonSelect
    const person =
      personId === undefined
        ? await prisma.person.create({ data: personData, select })
        : await prisma.person.update({
            where: { id: personId },
            data: {
              ...personData,
              // Zu welcher Gliederung die Person gehört, steht im Profil und ändert sich mit der Anmeldung nicht
              gliederungId: undefined,
              notfallkontakte: { deleteMany: {}, create: input.data.notfallkontaktPersonen },
            },
            select,
          })

    await updateMeiliPerson({
      id: person.id,
      firstname: person.firstname,
      lastname: person.lastname,
      birthday: person.birthday,
      email: person.email,
      gliederung: person.gliederung,
    })

    const teilnahme = await volleTeilnahme(veranstaltungId)
    if (input.data.uebernachtungsTage) teilnahme.uebernachtungsTage = input.data.uebernachtungsTage
    if (input.data.mahlzeitenIds) teilnahme.mahlzeiten.connect = input.data.mahlzeitenIds.map((id) => ({ id }))
    const { anreise, abreise, ankunft, unterkunftWunsch } = input.data

    const accessToken = randomUUID()
    const anmeldung = await prisma.anmeldung.create({
      data: {
        unterveranstaltungId: unterveranstaltung.id,
        accountId: ctx.accountId,
        personId: person.id,
        ...teilnahme,
        ...tshirt,
        ...(type === 'CREW' && { anreise, abreise, ankunft, unterkunftWunsch: unterkunftWunsch || null }),
        comment: input.data.comment,
        createdAt: new Date(),
        customFieldValues: {
          createMany: customFieldValuesCreateMany(input.customFieldValues),
        },
        accessToken,
      },
    })

    // Ohne Login gehört die Anmeldung zum Konto der E-Mail-Adresse. Fehlt es, entsteht es hier.
    let mitKonto = false
    let assignmentCode: string | null = null
    if (!ctx.authenticated) {
      const konto = (await findAccountByEmail(input.data.email)) ?? (await kontoAusAnmeldung(input.data.email))
      mitKonto = konto?.zugang === 'TEILNEHMEND' && konto.status !== 'DEAKTIVIERT'
      // Mit einem Konto der Verwaltung lässt sie sich nur von dort aus übernehmen
      assignmentCode = mitKonto ? null : randomUUID()
      await prisma.anmeldung.update({
        where: { id: anmeldung.id },
        data: mitKonto ? { accountId: konto?.id } : { assignmentCode },
      })
    }

    if (anmeldeLink !== null) {
      await prisma.anmeldungLink.update({
        where: {
          id: anmeldeLink.id,
        },
        data: {
          anmeldungId: anmeldung.id,
          usedAt: new Date(),
          accessToken: null,
        },
      })
    }

    await logActivity({
      type: personId === undefined ? 'CREATE' : 'UPDATE',
      description:
        personId === undefined
          ? 'Person über das Anmeldeformular angelegt'
          : 'Angaben zur Person über das Anmeldeformular geändert',
      causerId: ctx.accountId ?? undefined,
      subjectType: 'person',
      subjectId: person.id,
    })
    await logActivity({
      type: 'CREATE',
      description: 'Anmeldung eingegangen',
      causerId: ctx.accountId ?? undefined,
      subjectType: 'anmeldung',
      subjectId: anmeldung.id,
    })

    await sendeZurAnmeldung('ANMELDUNG_EINGEGANGEN', anmeldung.id, {
      konto: kontohinweis(input.data.email, mitKonto, assignmentCode),
      // Ohne den Code käme die Anmeldung nicht ins Konto
      trotzdem: assignmentCode !== null,
    })

    // Damit lässt sich direkt nach dem Abschicken das Foto hochladen, wie über den Link in der E-Mail
    return { anmeldungId: anmeldung.id, accessToken }
  },
})
