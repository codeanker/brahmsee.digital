import { AccountStatus, Role, type Prisma } from '@prisma/client'
import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import { getEntityIdFromHeader } from '../../../authentication.js'
import prisma from '../../../prisma.js'
import { managedUnterveranstaltungWhere } from '../../../util/accessScope.js'
import { zodSafe } from '../../../util/zod.js'
import { sheetQuerySchema } from '../sheets.schema.js'

export type AuthorizeResults = Omit<Extract<Awaited<ReturnType<typeof sheetAuthorize>>, { ok: true }>, 'ok'>

export const authorize = createMiddleware<{
  Variables: AuthorizeResults
}>(async (ctx, next) => {
  const result = await sheetAuthorize(ctx)
  if (!result.ok) {
    return ctx.text(result.message, result.status)
  }

  ctx.set('query', result.query)
  ctx.set('account', result.account)
  ctx.set('unterveranstaltungWhere', result.unterveranstaltungWhere)

  await next()
})

function getAccountId(jwt: string) {
  try {
    return getEntityIdFromHeader(`Bearer ${jwt}`)
  } catch {
    // abgelaufen oder ungültig
    return undefined
  }
}

async function sheetAuthorize(ctx: Context) {
  const [success, query] = await zodSafe(sheetQuerySchema, ctx.req.query())
  if (!success) {
    return { ok: false, status: 400, message: 'Bad Request' } as const
  }

  const accountId = getAccountId(query.jwt)
  if (accountId === undefined) {
    return { ok: false, status: 401, message: 'Unauthorized' } as const
  }

  const account = await prisma.account.findUnique({
    where: {
      id: accountId,
      status: AccountStatus.AKTIV,
    },
    select: {
      role: true,
      person: {
        select: {
          firstname: true,
          lastname: true,
        },
      },
    },
  })

  if (account === null) {
    return { ok: false, status: 401, message: 'Unauthorized' } as const
  }
  if (account.role !== Role.ADMIN && account.role !== Role.GLIEDERUNG_ADMIN) {
    return { ok: false, status: 403, message: 'Forbidden' } as const
  }

  // Die angefragten Ausschreibungen, begrenzt auf die, die der Account verwaltet
  const unterveranstaltungWhere: Prisma.UnterveranstaltungWhereInput = {
    AND: [
      { id: query.unterveranstaltungId, veranstaltungId: query.veranstaltungId },
      managedUnterveranstaltungWhere({ accountId, account }),
    ],
  }

  return { ok: true, query, account, unterveranstaltungWhere } as const
}
