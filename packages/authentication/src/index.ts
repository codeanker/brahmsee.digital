import brypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import type { StringValue } from 'ms'
import z from 'zod'

export { type StringValue }

// strict object prevents with parse unwanted additional properties
const ZAuthenticateJwtPayloadSchema = z.strictObject({
  sub: z.string(),
  /** Zugang, über den der Login lief. Ältere Token haben ihn nicht. */
  zugang: z.string().optional(),
  /** Zählt hoch, wenn alle Sitzungen des Accounts enden sollen. Ältere Token haben ihn nicht. */
  sitzung: z.number().optional(),
})

type TAuthenticateJwtPayloadSchema = z.infer<typeof ZAuthenticateJwtPayloadSchema>

// schema for the JWT token with payload and expiration / issued at
const ZAuthenticateJwtSchema = ZAuthenticateJwtPayloadSchema.extend({
  iat: z.number(),
  exp: z.number(),
})
type TAuthenticateJwtSchema = z.infer<typeof ZAuthenticateJwtSchema>

function verify(token: string, jwtSecret: string): TAuthenticateJwtSchema {
  const jwtAuth = jwt.verify(token, jwtSecret) as TAuthenticateJwtSchema
  ZAuthenticateJwtSchema.parse(jwtAuth)
  return jwtAuth
}

function sign(payload: TAuthenticateJwtPayloadSchema, jwtSecret: string, expiresIn: StringValue) {
  ZAuthenticateJwtPayloadSchema.parse(payload)
  return jwt.sign(payload, jwtSecret, {
    expiresIn,
  })
}

export function hashPassword(password: string) {
  return brypt.hash(password, 10)
}

export async function passwordMatches(hash: string | null, password: string) {
  if (!hash) return false
  return await brypt.compare(password, hash)
}

export function createAuthentication({ jwtSecret, expiresIn }: { jwtSecret: string; expiresIn: StringValue }) {
  function readToken(authorizationHeader: string | undefined) {
    if (authorizationHeader?.startsWith('Bearer ')) {
      return verify(authorizationHeader.substring('Bearer '.length), jwtSecret)
    }
  }

  return {
    readToken,
    sign(this: void, payload: TAuthenticateJwtPayloadSchema, gueltig: StringValue = expiresIn) {
      return sign(payload, jwtSecret, gueltig)
    },
  }
}
