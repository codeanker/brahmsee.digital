import { apiClient } from '@/api'
import { handleUpload } from '@/helpers/handleUpload'
import { titelbilder } from '@codeanker/api'

/** WebP zeigen einige Programme für E-Mails nicht an */
export const bildarten = 'image/png,image/jpeg,image/gif'

export async function ladeMailbildHoch(datei: File) {
  const { id: fileId } = await handleUpload(datei)
  const { id } = await apiClient.email.bildAnlegen.mutate({ fileId })
  return id
}

/** Adresse eines Titelbilds, mitgeliefert oder hochgeladen. Ohne Bild gibt es keine. */
export function titelbildUrl(titelbild: string, standard = 'ohne'): string | undefined {
  if (titelbild === 'standard') return titelbildUrl(standard)
  if (titelbild === 'ohne') return undefined
  return titelbilder.some(({ wert }) => wert === titelbild) ? `/img/mail/${titelbild}.jpg` : `/api/mail/bild/${titelbild}`
}
