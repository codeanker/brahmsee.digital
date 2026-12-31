import { toast } from 'vue-sonner'

const hoechstens = 20_000_000

/** Fotos und PDF, die sich als Beleg hochladen lassen. Fällt etwas weg, gibt es eine Meldung. */
export function waehlbareBelege(liste: FileList | null | undefined, anzahl = 1): File[] {
  const alle = Array.from(liste ?? []).slice(0, anzahl)
  const passend = alle.filter((datei) => datei.size <= hoechstens && (/^image\/|\/pdf$/.test(datei.type) || /\.hei[cf]$/i.test(datei.name)))
  if (passend.length < alle.length) toast.error('Belege gehen als Foto oder PDF mit höchstens 20 MB.')
  return passend
}
