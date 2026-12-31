import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  WebAuthnError,
} from '@simplewebauthn/browser'

import { apiClient } from '@/api'
import { errorMessage } from '@/composables/useVeranstaltungPatch'

export const kannPasskey = browserSupportsWebAuthn()

/** Öffnet den Dialog des Browsers und legt einen Passkey an */
export async function legePasskeyAn(ausweis: string) {
  const optionsJSON = await apiClient.authentication.faktorPasskeyVorbereiten.mutate({ ausweis })
  const antwort = await startRegistration({ optionsJSON })
  return apiClient.authentication.faktorPasskeyEinrichten.mutate({
    ausweis,
    antwort: { ...antwort, clientExtensionResults: {} },
  })
}

/** Lässt den Browser die Aufgabe des Servers unterschreiben */
export async function bestaetigeMitPasskey(ausweis: string) {
  const optionsJSON = await apiClient.authentication.faktorPasskeyAufgabe.mutate({ ausweis })
  return { ...(await startAuthentication({ optionsJSON })), clientExtensionResults: {} }
}

/** Fehler beim zweiten Faktor. Bricht jemand den Dialog des Browsers ab, kommt der Fehler nicht vom Server. */
export function faktorFehler(fehler: unknown) {
  if (fehler instanceof WebAuthnError || fehler instanceof DOMException || (fehler as Error).name === 'NotAllowedError') {
    return 'Der Passkey wurde nicht bestätigt. Versuche es noch einmal oder nimm einen anderen Weg.'
  }
  return errorMessage(fehler, 'Das hat nicht geklappt. Prüfe deine Verbindung und versuche es noch einmal.', [
    'BAD_REQUEST',
    'UNAUTHORIZED',
    'TOO_MANY_REQUESTS',
  ])
}
