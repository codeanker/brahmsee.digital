import { AccountStatus, type Prisma } from '@prisma/client'
import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import { getAccountFromHeader } from '../../../authentication.js'
import prisma from '../../../prisma.js'
import type { Recht } from '../../../rechte.js'
import { managedUnterveranstaltungWhere } from '../../../util/accessScope.js'
import logActivity from '../../../util/activity.js'
import { hatRecht, leseZugriffe, zugriffSelect, type Actor } from '../../../util/zugriff.js'
import { zodSafe } from '../../../util/zod.js'
import { alterWhere, exportName } from '../auswahl.js'
import { sheetQuerySchema } from '../sheets.schema.js'

export type AuthorizeResults = Omit<Extract<Awaited<ReturnType<typeof sheetAuthorize>>, { ok: true }>, 'ok'>

/** Prüft das Recht, das die Datei verlangt, und begrenzt sie auf die Ausschreibungen, für die es gilt */
export const authorize = (recht: Recht) => createMiddleware<{
  Variables: AuthorizeResults
}>(async (ctx, next) => {
  const result = await sheetAuthorize(ctx, recht)
  if (!result.ok) {
    return ctx.text(result.message, result.status)
  }

  ctx.set('query', result.query)
  ctx.set('account', result.account)
  ctx.set('accountId', result.accountId)
  ctx.set('actor', result.actor)
  ctx.set('unterveranstaltungWhere', result.unterveranstaltungWhere)
  ctx.set('anmeldungWhere', result.anmeldungWhere)

  await next()

  const name = exportName(ctx.req.path, result.query.mode)
  if (ctx.res.ok && name !== undefined) {
    const { veranstaltungId, unterveranstaltungId } = result.query
    await logActivity({
      type: 'OTHER',
      description: `${name} heruntergeladen`,
      causerId: result.accountId,
      subjectType: unterveranstaltungId ? 'unterveranstaltung' : 'veranstaltung',
      subjectId: unterveranstaltungId ?? veranstaltungId,
      metadata: { export: name },
    })
  }
})

export type AuthorizeAccountResults = Omit<Extract<Awaited<ReturnType<typeof accountAuthorize>>, { ok: true }>, 'ok'>

/** Für Dateien, die zu keiner einzelnen Veranstaltung gehören */
export const authorizeAccount = (recht: Recht) =>
  createMiddleware<{ Variables: AuthorizeAccountResults }>(async (ctx, next) => {
    const result = await accountAuthorize(ctx.req.query('jwt') ?? '', recht)
    if (!result.ok) return ctx.text(result.message, result.status)
    ctx.set('account', result.account)
    ctx.set('accountId', result.accountId)
    ctx.set('actor', result.actor)
    await next()
  })

function readJwt(jwt: string) {
  try {
    return getAccountFromHeader(`Bearer ${jwt}`)
  } catch {
    // abgelaufen oder ungültig
    return undefined
  }
}

/** Prüft Login und Recht. Ohne Login gibt es 401, ohne Recht 403. */
async function accountAuthorize(jwt: string, recht: Recht) {
  const token = readJwt(jwt)
  if (token === undefined) {
    return { ok: false, status: 401, message: 'Unauthorized' } as const
  }

  const account = await prisma.account.findUnique({
    where: {
      ...token,
      status: AccountStatus.AKTIV,
    },
    select: {
      ...zugriffSelect,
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
  const accountId = token.id
  const actor: Actor = { accountId, account, zugriffe: leseZugriffe(account) }
  if (!hatRecht(actor, recht)) {
    return { ok: false, status: 403, message: 'Forbidden' } as const
  }

  return { ok: true, accountId, account, actor } as const
}

async function sheetAuthorize(ctx: Context, recht: Recht) {
  const [success, query] = await zodSafe(sheetQuerySchema, ctx.req.query())
  if (!success) {
    return { ok: false, status: 400, message: 'Bad Request' } as const
  }
  const login = await accountAuthorize(query.jwt, recht)
  if (!login.ok) return login
  const { accountId, account, actor } = login

  // Die angefragten Ausschreibungen, begrenzt auf die, die der Account verwaltet
  const unterveranstaltungWhere: Prisma.UnterveranstaltungWhereInput = {
    AND: [
      { id: query.unterveranstaltungId, veranstaltungId: query.veranstaltungId },
      managedUnterveranstaltungWhere(actor, recht),
    ],
  }

  const veranstaltung = await prisma.veranstaltung.findFirst({
    where: {
      id: query.veranstaltungId,
      unterveranstaltungen: query.unterveranstaltungId ? { some: { id: query.unterveranstaltungId } } : undefined,
    },
    select: { beginn: true },
  })
  if (veranstaltung === null) {
    return { ok: false, status: 404, message: 'Not Found' } as const
  }
  const anmeldungWhere: Prisma.AnmeldungWhereInput = {
    AND: [{ unterveranstaltung: unterveranstaltungWhere }, alterWhere(query.alter, veranstaltung.beginn)],
  }

  return { ok: true, query, accountId, account, actor, unterveranstaltungWhere, anmeldungWhere } as const
}
