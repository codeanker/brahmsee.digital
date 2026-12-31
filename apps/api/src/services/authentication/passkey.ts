import type { ZweiterFaktor } from '@prisma/client'
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server'
import { z } from 'zod'

import config from '../../config.js'
import { logger } from '../../logger.js'
import prisma from '../../prisma.js'

const log = logger.child({ label: 'passkey' })

/** Der Browser erfährt nur, dass es nicht geklappt hat, der Grund steht im Log */
const abgelehnt = (fehler: unknown) => {
  log.warn(`Passkey abgelehnt: ${fehler instanceof Error ? fehler.message : String(fehler)}`)
  return undefined
}

/** Ein Passkey gehört zu genau einer Adresse, das ist die der Anwendung */
const { hostname: rpID, origin } = new URL(config.clientUrl)

/**
 * Der Browser prüft bei Passkeys nur den Namen, nicht den Port. In der Entwicklung leitet VS Code oft auf einen
 * anderen Port um, deshalb zählt bei localhost nur der Name. Überall sonst muss die ganze Adresse stimmen.
 */
export function erwarteteAdresse(clientDataJSON: string, adresse = origin) {
  if (new URL(adresse).hostname !== 'localhost') return adresse
  try {
    const { origin: herkunft } = JSON.parse(Buffer.from(clientDataJSON, 'base64url').toString()) as { origin: string }
    return new URL(herkunft).hostname === 'localhost' ? herkunft : adresse
  } catch {
    return adresse
  }
}

const zText = z.string().max(20_000)
const zAntwort = {
  id: zText,
  rawId: zText,
  type: z.literal('public-key'),
  authenticatorAttachment: z.enum(['cross-platform', 'platform']).optional(),
  clientExtensionResults: z.record(z.unknown()),
}
export const zNeuerPasskey = z.object({
  ...zAntwort,
  response: z.object({ clientDataJSON: zText, attestationObject: zText, transports: z.array(zText).max(10).optional() }),
})
export const zPasskey = z.object({
  ...zAntwort,
  response: z.object({ clientDataJSON: zText, authenticatorData: zText, signature: zText, userHandle: zText.optional() }),
})

/** Merkt sich die Aufgabe, die der Browser unterschreiben soll. Es gilt immer nur die letzte. */
const merkeAufgabe = (accountId: string, passkeyAufgabe: string) =>
  prisma.account.update({ where: { id: accountId }, data: { passkeyAufgabe }, select: { id: true } })

/** Jede Aufgabe lässt sich einmal lösen, auch bei gleichzeitigen Anfragen */
async function verbraucheAufgabe(accountId: string) {
  const { passkeyAufgabe } = await prisma.account.findUniqueOrThrow({
    where: { id: accountId },
    select: { passkeyAufgabe: true },
  })
  if (passkeyAufgabe === null) return undefined
  const { count } = await prisma.account.updateMany({
    where: { id: accountId, passkeyAufgabe },
    data: { passkeyAufgabe: null },
  })
  return count === 1 ? passkeyAufgabe : undefined
}

export async function aufgabeZumAnlegen(account: { id: string; email: string }) {
  const options = await generateRegistrationOptions({
    rpName: 'brahmsee.digital',
    rpID,
    userName: account.email,
    userID: new TextEncoder().encode(account.id),
    attestationType: 'none',
    authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
  })
  await merkeAufgabe(account.id, options.challenge)
  return options
}

export async function pruefeNeuenPasskey(accountId: string, antwort: z.infer<typeof zNeuerPasskey>) {
  const expectedChallenge = await verbraucheAufgabe(accountId)
  if (expectedChallenge === undefined) return undefined
  const ergebnis = await verifyRegistrationResponse({
    response: antwort as RegistrationResponseJSON,
    expectedChallenge,
    expectedOrigin: erwarteteAdresse(antwort.response.clientDataJSON),
    expectedRPID: rpID,
    requireUserVerification: false,
  }).catch(abgelehnt)
  if (!ergebnis?.verified) return undefined
  const { id, publicKey, counter, transports } = ergebnis.registrationInfo.credential
  return {
    art: 'PASSKEY' as const,
    credentialId: id,
    publicKey: Buffer.from(publicKey),
    zaehler: BigInt(counter),
    transports: transports ?? [],
  }
}

const passkeyVon = (faktoren: ZweiterFaktor[]) => faktoren.find(({ art }) => art === 'PASSKEY')

export async function aufgabeZumAnmelden(account: { id: string; faktoren: ZweiterFaktor[] }) {
  const passkey = passkeyVon(account.faktoren)
  if (!passkey?.credentialId) return undefined
  const options = await generateAuthenticationOptions({
    rpID,
    allowCredentials: [
      { id: passkey.credentialId, transports: passkey.transports as AuthenticatorTransport[] },
    ],
    userVerification: 'preferred',
  })
  await merkeAufgabe(account.id, options.challenge)
  return options
}

export async function pruefePasskey(account: { id: string; faktoren: ZweiterFaktor[] }, antwort: z.infer<typeof zPasskey>) {
  const passkey = passkeyVon(account.faktoren)
  const expectedChallenge = await verbraucheAufgabe(account.id)
  if (!passkey?.credentialId || !passkey.publicKey || expectedChallenge === undefined) return false
  if (antwort.id !== passkey.credentialId) return false

  const ergebnis = await verifyAuthenticationResponse({
    response: antwort as AuthenticationResponseJSON,
    expectedChallenge,
    expectedOrigin: erwarteteAdresse(antwort.response.clientDataJSON),
    expectedRPID: rpID,
    credential: {
      id: passkey.credentialId,
      publicKey: new Uint8Array(passkey.publicKey),
      counter: Number(passkey.zaehler),
    },
    requireUserVerification: false,
  }).catch(abgelehnt)
  if (!ergebnis?.verified) return false

  await prisma.zweiterFaktor.update({
    where: { id: passkey.id },
    data: { zaehler: BigInt(ergebnis.authenticationInfo.newCounter) },
    select: { id: true },
  })
  return true
}
