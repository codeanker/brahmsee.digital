import { Prisma, type ActivityType, type Role } from '@prisma/client'
import { TRPCError, initTRPC } from '@trpc/server'
import superjson from 'superjson'

import config from './config.js'
import { type Context } from './context.js'
import { logger } from './logger.js'
import { trpc_call_duration } from './metrics.js'
import logActivity from './util/activity.js'
import { hatRecht, type RechtOderIrgendeins } from './util/zugriff.js'

const t = initTRPC.context<Context>().create({
  transformer: superjson,
})

export const middleware = t.middleware
const loggerMiddleware = middleware(async (opts) => {
  const start = Date.now()
  const result = await opts.next()
  const durationMs = Date.now() - start
  const meta = { path: opts.path, type: opts.type, durationMs }

  trpc_call_duration.observe(
    {
      path: meta.path,
    },
    durationMs
  )

  const causer = opts.ctx.authenticated ? opts.ctx.accountId : 'public'

  if (result.ok) logger.info(`[${causer}] ${meta.path}.${meta.type} [${durationMs}ms]`)
  else {
    const stack = config.loggingLevel === 'debug' ? result.error.stack : result.error.message
    // maybe dont log all errors
    logger.error(`[${causer}] ${meta.path}.${meta.type} [${durationMs}ms] ${stack}`)
  }
  return result
})

/** Findet Prisma einen Datensatz nicht (z.B. bei `findFirstOrThrow`), ist das kein Serverfehler. */
const notFoundMiddleware = middleware(async (opts) => {
  const result = await opts.next()
  if (!result.ok) {
    const { cause } = result.error
    if (cause instanceof Prisma.PrismaClientKnownRequestError && cause.code === 'P2025') {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Der Datensatz wurde nicht gefunden', cause })
    }
  }
  return result
})

const logActivityMiddleware = middleware(async (opts) => {
  const result = await opts.next()

  if (result.ok) {
    let type: ActivityType | undefined = undefined
    const [subject, operation] = opts.path.split('.')

    if (operation == undefined) {
      type = 'OTHER'
    } else if (operation.endsWith('Create')) {
      type = 'CREATE'
    } else if (operation.endsWith('Patch')) {
      type = 'UPDATE'
    } else if (operation.endsWith('Remove')) {
      type = 'DELETE'
    }

    if (type !== undefined) {
      // const rawInput = opts.getRawInput() as { id: number }
      const resultData = result.data as { id?: string }
      const subjectId = type === 'CREATE' ? resultData?.id : '9999'
      if (subjectId) {
        logger.verbose(`Recording activity ${opts.path} of type ${type}`)
        await logActivity({
          subjectId,
          subjectType: subject || 'NO_SUBJECT',
          causerId: opts.ctx.authenticated ? opts.ctx.accountId : undefined,
          type,
        })
      }
    }
  }

  return result
})

export type Berechtigung =
  | {
      /** Rollen des Accounts, die den Endpunkt aufrufen dürfen */
      roleIds: Role[]
      /** Auch für Personen, die noch auf den Zugriff auf eine Gliederung warten */
      ohneZugriff?: boolean
    }
  | {
      /**
       * Recht, das der Account irgendwo haben muss, bei mehreren genügt eines. `*` heißt: irgendeine Rolle in der
       * Verwaltung. Für welche Daten es gilt, prüft der Handler mit den Funktionen aus `util/accessScope.ts`.
       */
      recht: RechtOderIrgendeins | RechtOderIrgendeins[]
    }

const verboten = (message: string) => new TRPCError({ code: 'FORBIDDEN', message })

function pruefe(berechtigung: Berechtigung, ctx: AuthenticatedContext) {
  if ('recht' in berechtigung) {
    if (![berechtigung.recht].flat().some((recht) => hatRecht(ctx, recht))) {
      throw verboten('Dafür fehlt dir das Recht.')
    }
    return
  }

  const { role, zugang, rollen } = ctx.account
  if (!berechtigung.roleIds.includes(role)) {
    throw verboten(`You are not allowed to access this resource with "${role}"`)
  }
  // Rolle USER mit dem Login der Verwaltung und ohne vergebene Rolle: wartet auf den Zugriff und nimmt nicht teil
  if (role === 'USER' && zugang === 'VERWALTUNG' && rollen.length === 0 && !berechtigung.ohneZugriff) {
    throw verboten('Dafür brauchst du zuerst den Zugriff auf eine Gliederung.')
  }
}

const isAuthed = (berechtigung: Berechtigung) =>
  t.middleware((opts) => {
    if (!opts.ctx.authenticated) {
      throw verboten('You are not allowed to access this resource')
    }
    pruefe(berechtigung, opts.ctx)

    return opts.next<AuthenticatedContext>({
      ...opts,
      ctx: opts.ctx,
    })
  })

export type AuthenticatedContext = Extract<Context, { authenticated: true }>

export const router = t.router
export const mergeRouters = t.mergeRouters

/**
/**
 * Public (unauthed) procedure
 *
 * This is the base piece you use to build new queries and mutations on your
 * tRPC API. It does not guarantee that a user querying is authorized, but you
 * can still access user session data if they are logged in
 */
export const publicProcedure = t.procedure.use(loggerMiddleware).use(notFoundMiddleware)

/**
 * Protected (authed) procedure
 *
 * If you want a query or mutation to ONLY be accessible to logged in users, use
 * this. It verifies the session is valid and guarantees ctx.session.user is not
 * null
 *
 * @see https://trpc.io/docs/procedures
 */
export const protectedProcedure = (berechtigung: Berechtigung) =>
  t.procedure
    .use(loggerMiddleware)
    .use(notFoundMiddleware)
    .use(isAuthed(berechtigung))
    .use(logActivityMiddleware)
