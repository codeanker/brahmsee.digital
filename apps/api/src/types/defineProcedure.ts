import type { Role } from '@prisma/client'
import type { z } from 'zod'

import { protectedProcedure, publicProcedure, router, type AuthenticatedContext } from '../trpc.js'
import type { Context } from '../context.js'

export type MaybePromise<TType> = Promise<TType> | TType

export function defineProtectedQueryProcedure<
  const TProcedureKey extends string,
  TInputSchema extends z.ZodSchema,
  TProcedureResult,
>(config: {
  /** Der Key unter dem der Endpunkt aufgerufen werden kann */
  key: TProcedureKey
  /** Das Schema der Eingabedaten */
  inputSchema: TInputSchema
  /** Der Handler der die Daten verarbeitet */
  handler: (options: { ctx: AuthenticatedContext; input: z.infer<TInputSchema> }) => MaybePromise<TProcedureResult>
  /** roles */
  roleIds: Role[]
  /** Auch für Personen, die noch auf den Zugriff auf eine Gliederung warten */
  ohneZugriff?: boolean
}) {
  const procedure = protectedProcedure(config.roleIds, config.ohneZugriff)
    .input(config.inputSchema)
    .query((opts) => config.handler(opts))
  return router({
    [config.key]: procedure,
  } as { [k in TProcedureKey]: typeof procedure })
}

export function defineProtectedMutateProcedure<
  const TProcedureKey extends string,
  TInputSchema extends z.ZodSchema,
  TProcedureResult,
>(config: {
  /** Der Key unter dem der Endpunkt aufgerufen werden kann */
  key: TProcedureKey
  /** Das Schema der Eingabedaten */
  inputSchema: TInputSchema
  /** Der Handler der die Daten verarbeitet */
  handler: (options: { ctx: AuthenticatedContext; input: z.infer<TInputSchema> }) => MaybePromise<TProcedureResult>
  /** roles */
  roleIds: Role[]
  /** Auch für Personen, die noch auf den Zugriff auf eine Gliederung warten */
  ohneZugriff?: boolean
}) {
  const procedure = protectedProcedure(config.roleIds, config.ohneZugriff)
    .input(config.inputSchema)
    .mutation((opts) => config.handler(opts))
  return router({
    [config.key]: procedure,
  } as { [k in TProcedureKey]: typeof procedure })
}

export function definePublicQueryProcedure<
  const TProcedureKey extends string,
  TInputSchema extends z.ZodSchema,
  TProcedureResult,
>(config: {
  /** Der Key unter dem der Endpunkt aufgerufen werden kann */
  key: TProcedureKey
  /** Das Schema der Eingabedaten */
  inputSchema: TInputSchema
  /** Der Handler der die Daten verarbeitet */
  handler: (options: { ctx: Context; input: z.infer<TInputSchema> }) => MaybePromise<TProcedureResult>
}) {
  const procedure = publicProcedure.input(config.inputSchema).query((opts) => config.handler(opts))
  return router({
    [config.key]: procedure,
  } as { [k in TProcedureKey]: typeof procedure })
}

export function definePublicMutateProcedure<
  const TProcedureKey extends string,
  TInputSchema extends z.ZodSchema,
  TProcedureResult,
>(config: {
  /** Der Key unter dem der Endpunkt aufgerufen werden kann */
  key: TProcedureKey
  /** Das Schema der Eingabedaten */
  inputSchema: TInputSchema
  /** Der Handler der die Daten verarbeitet */
  handler: (options: { ctx: Context; input: z.infer<TInputSchema> }) => MaybePromise<TProcedureResult>
}) {
  const procedure = publicProcedure.input(config.inputSchema).mutation((opts) => config.handler(opts))
  return router({
    [config.key]: procedure,
  } as { [k in TProcedureKey]: typeof procedure })
}
