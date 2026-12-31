import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const sekunden = 30

/** Neues Geheimnis mit 160 Bit, wie es RFC 4226 empfiehlt, als Base32 für die App */
export function neuesGeheimnis() {
  const bits = [...randomBytes(20)].map((byte) => byte.toString(2).padStart(8, '0')).join('')
  return bits.replace(/.{5}/g, (fuenf) => alphabet[parseInt(fuenf, 2)]!)
}

function leseBase32(text: string) {
  const bits = [...text].map((zeichen) => alphabet.indexOf(zeichen).toString(2).padStart(5, '0')).join('')
  return Buffer.from(Array.from(bits.match(/.{8}/g) ?? [], (byte) => parseInt(byte, 2)))
}

export const schrittUm = (zeit = Date.now()) => Math.floor(zeit / 1000 / sekunden)

/** Sechsstelliger Code nach RFC 6238 */
export function totpCode(geheimnis: string, schritt = schrittUm()) {
  const zaehler = Buffer.alloc(8)
  zaehler.writeBigUInt64BE(BigInt(schritt))
  const hash = createHmac('sha1', leseBase32(geheimnis)).update(zaehler).digest()
  const ab = hash[hash.length - 1]! & 0xf
  return ((hash.readUInt32BE(ab) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0')
}

/** Liefert den Zeitschritt, zu dem der Code passt. Einen Schritt davor und danach lassen wir gelten, falls die Uhr abweicht. */
export function passenderSchritt(geheimnis: string, code: string) {
  const jetzt = schrittUm()
  return [jetzt, jetzt - 1, jetzt + 1].find((schritt) =>
    timingSafeEqual(Buffer.from(totpCode(geheimnis, schritt)), Buffer.from(code.padStart(6).slice(0, 6)))
  )
}

/** Inhalt des QR-Codes, auf dem Smartphone öffnet die Adresse direkt die App */
export function totpAdresse(geheimnis: string, email: string) {
  const name = encodeURIComponent(`brahmsee.digital:${email}`)
  return `otpauth://totp/${name}?secret=${geheimnis}&issuer=brahmsee.digital`
}
