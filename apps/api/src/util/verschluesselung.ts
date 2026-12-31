import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'

import config from '../config.js'

const { faktorSecret, secret } = config.authentication

/** Ohne eigenen Schlüssel leiten wir einen aus dem des Logins ab. Wird der getauscht, müssen alle neu einrichten. */
const schluessel = Buffer.from(hkdfSync('sha256', faktorSecret || secret, '', 'zweiter-faktor', 32))

/**
 * Verschlüsselt einen Text. Der Zweck gehört zur Prüfsumme: Was für einen Zweck verschlüsselt wurde, lässt sich für
 * einen anderen nicht öffnen.
 */
export function verschluesseln(zweck: string, text: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', schluessel, iv).setAAD(Buffer.from(zweck))
  const inhalt = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), inhalt]).toString('base64url')
}

/** Wirft, wenn der Text verändert wurde oder zu einem anderen Zweck gehört */
export function entschluesseln(zweck: string, wert: string) {
  const daten = Buffer.from(wert, 'base64url')
  const decipher = createDecipheriv('aes-256-gcm', schluessel, daten.subarray(0, 12), { authTagLength: 16 })
    .setAAD(Buffer.from(zweck))
    .setAuthTag(daten.subarray(12, 28))
  return Buffer.concat([decipher.update(daten.subarray(28)), decipher.final()]).toString('utf8')
}
