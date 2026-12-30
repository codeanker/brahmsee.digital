/** Wert in der Auswahl, wenn jemand kein T-Shirt möchte */
export const OHNE = 'ohne'

export const alsGroesseId = (auswahl: string) => (auswahl === OHNE ? null : auswahl)

type Bestellung = {
  tshirtBestellt: boolean
  tshirtGroesse: { name: string } | null
  tshirtAngebot: { offen: boolean; nachtragbar: boolean } | null
}

export function tshirtText({ tshirtBestellt, tshirtGroesse }: Bestellung) {
  if (!tshirtBestellt) return 'Ohne T-Shirt'
  return tshirtGroesse?.name ?? 'Größe fehlt noch'
}

/** Bis bei der Druckerei bestellt ist, lässt sich wenigstens eine fehlende Größe nachtragen */
export function tshirtAenderbar({ tshirtBestellt, tshirtGroesse, tshirtAngebot }: Bestellung) {
  return !!tshirtAngebot && (tshirtAngebot.offen || (tshirtBestellt && !tshirtGroesse && tshirtAngebot.nachtragbar))
}
