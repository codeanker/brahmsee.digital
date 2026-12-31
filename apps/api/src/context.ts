import { AccountStatus } from '@prisma/client'
import type { FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch'
import { getAccountFromHeader, type TokenAccount } from './authentication.js'
import prisma from './prisma.js'
import { leseZugriffe, zugriffSelect, type Zugriff } from './util/zugriff.js'

function getAuthorizationHeader(headers: FetchCreateContextFnOptions['req']['headers']) {
  if ('authorization' in headers && typeof headers['authorization'] === 'string') {
    return headers['authorization']
  } else {
    return headers.get('authorization')
  }
}

function getAccount({ id, zugang, sitzung }: TokenAccount) {
  return prisma.account.findFirst({
    where: {
      id,
      zugang,
      sitzung,
    },
    select: {
      id: true,
      activatedAt: true,
      email: true,
      status: true,
      ...zugriffSelect,
      person: {
        select: {
          firstname: true,
          lastname: true,
        },
      },
    },
  })
}

function readToken(headers: FetchCreateContextFnOptions['req']['headers']) {
  try {
    return getAccountFromHeader(getAuthorizationHeader(headers) ?? undefined)
  } catch {
    // Abgelaufen oder ungültig. Öffentliche Seiten und der Login müssen trotzdem gehen.
    return undefined
  }
}

export async function createContext({ req }: FetchCreateContextFnOptions): Promise<Context> {
  const token = readToken(req.headers)
  const account = token && (await getAccount(token))

  // Ein deaktivierter Account verliert den Zugriff sofort, auch wenn sein Token noch gilt
  if (!account || account.status !== AccountStatus.AKTIV) {
    return { authenticated: false, accountId: undefined, account: undefined, zugriffe: [] }
  }
  return { authenticated: true, accountId: account.id, account, zugriffe: leseZugriffe(account) }
}

type AuthContext =
  | {
      authenticated: false
      accountId: undefined
      account: undefined
      zugriffe: []
    }
  | {
      authenticated: true
      accountId: string
      account: NonNullable<Awaited<ReturnType<typeof getAccount>>>
      /** Was der Account wo darf */
      zugriffe: Zugriff[]
    }

export type Context = AuthContext
