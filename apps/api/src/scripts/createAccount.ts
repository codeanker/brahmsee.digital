import { input, password as passwordInput, select, search } from '@inquirer/prompts'
import { Role } from '@prisma/client'

import prisma from '../prisma.js'
import { getAccountCreateData } from '../services/account/schema/account.schema.js'
import logActivity from '../util/activity.js'
import { getEnumOptions, roleMapping } from '../client.js'

async function createUser() {
  const email = await input({ message: 'E-Mail' })
  const firstname = await input({ message: 'Vorname' })
  const lastname = await input({ message: 'Nachname' })
  const password = await passwordInput({ message: 'Passwort' })
  const roleId = await select({
    message: 'Rolle',
    choices: getEnumOptions(roleMapping).map((option) => {
      return {
        name: option.label,
        value: option.value,
      }
    }),
  })

  // In einer leeren Datenbank gibt es noch keine Gliederung. Nur GLIEDERUNG_ADMIN braucht zwingend eine.
  const brauchtGliederung = roleId === Role.GLIEDERUNG_ADMIN
  if (brauchtGliederung && (await prisma.gliederung.count()) === 0) {
    console.error('Es gibt noch keine Gliederung. Lege zuerst als System Admin eine an.')
    process.exit(1)
  }

  async function selectGliederung(): Promise<string | undefined> {
    return await search({
      message: 'Deine Gliederung',
      source: async (term) => {
        const results = await prisma.gliederung.findMany({
          where: {
            name: {
              contains: term,
              mode: 'insensitive',
            },
          },
        })

        return [
          ...results.map((v) => ({ name: v.name, value: v.id })),
          ...(brauchtGliederung ? [] : [{ name: 'Ohne Gliederung', value: undefined }]),
        ]
      },
    })
  }

  const gliederungId = await selectGliederung()
  const accountData = await getAccountCreateData({
    email: email,
    firstname: firstname,
    lastname: lastname,
    password: password,
    roleId: roleId,
    isActiv: true,
    gliederungId,
    adminInGliederungId: brauchtGliederung ? gliederungId : undefined,
    birthday: new Date(),
    gender: 'FEMALE',
  })

  const res = await prisma.account.create({
    data: {
      ...accountData,
      status: 'AKTIV',
      activationToken: null,
    },
    select: {
      id: true,
    },
  })

  await logActivity({
    type: 'CREATE',
    description: `account was created via CLI script`,
    subjectType: 'account',
    subjectId: res.id,
  })

  console.log('Nutzer erstellt')
  process.exit()
}

await createUser()
