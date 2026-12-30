import { createHmac, timingSafeEqual } from 'node:crypto'

import config from '../config.js'

function signatureOf(fileId: string, expires: number) {
  return createHmac('sha256', config.authentication.secret).update(`file:${fileId}:${expires}`).digest('hex')
}

/**
 * Parameter für einen Link auf eine lokale Datei, der nach `lifespan` Sekunden nicht mehr gilt.
 */
export function signFileAccess(fileId: string, lifespan: number, now = Date.now()) {
  const expires = Math.floor(now / 1000) + lifespan
  return new URLSearchParams({ expires: String(expires), signature: signatureOf(fileId, expires) })
}

export function isFileAccessValid(
  fileId: string,
  { expires, signature }: { expires?: string; signature?: string },
  now = Date.now()
) {
  const until = Number(expires)
  if (!signature || !Number.isInteger(until) || until * 1000 < now) {
    return false
  }

  const expected = Buffer.from(signatureOf(fileId, until))
  const actual = Buffer.from(signature)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}
