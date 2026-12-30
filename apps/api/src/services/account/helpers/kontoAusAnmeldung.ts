import type { Prisma } from '@prisma/client'
import dayjs from 'dayjs'

import prisma from '../../../prisma.js'

/**
 * Legt zu einer Anmeldung ohne Konto das Konto der Teilnehmenden an, wenn es zur Adresse noch keins gibt.
 * Das Konto gehört der sorgeberechtigten Person aus den Notfallkontakten, bei Erwachsenen der angemeldeten selbst.
 * Aktiv wird es mit dem ersten Code, der an die Adresse geht.
 */
export async function kontoAusAnmeldung(email: string) {
  const anmeldung = await prisma.anmeldung.findFirst({
    where: { accountId: null, person: { email: { equals: email, mode: 'insensitive' } } },
    orderBy: { createdAt: 'desc' },
    select: {
      person: {
        select: {
          id: true,
          email: true,
          telefon: true,
          birthday: true,
          gliederungId: true,
          account: { select: { id: true } },
          notfallkontakte: { orderBy: [{ istErziehungsberechtigt: 'desc' }, { id: 'asc' }], take: 1 },
        },
      },
    },
  })
  if (anmeldung === null) return null

  const { person } = anmeldung
  const kontakt = person.notfallkontakte[0]
  const minderjaehrig = person.birthday !== null && dayjs().diff(person.birthday, 'year') < 18
  const selbst = person.account === null && !(minderjaehrig && kontakt)

  const inhaber: Prisma.AccountCreateInput['person'] = selbst
    ? { connect: { id: person.id } }
    : {
        create: {
          firstname: kontakt?.firstname ?? '',
          lastname: kontakt?.lastname ?? '',
          email: person.email,
          telefon: kontakt?.telefon ?? person.telefon,
          gliederung: person.gliederungId ? { connect: { id: person.gliederungId } } : undefined,
        },
      }

  return prisma.account.create({
    data: { email: person.email.toLowerCase(), role: 'USER', zugang: 'TEILNEHMEND', status: 'OFFEN', person: inhaber },
    select: { id: true, email: true, zugang: true, status: true },
  })
}
