import prisma from '../../prisma.js'
import type { Recht } from '../../rechte.js'
import { personMitAngabenWhere } from '../../util/accessScope.js'
import type { Actor } from '../../util/zugriff.js'

/** Wie `sichtbareAngaben`, nur ausgehend von Personen statt von einer Anmeldung */
export async function sichtbareAngabenJePerson(actor: Actor, personIds: string[]) {
  const mitRecht = async (rechte: Recht[]) => {
    const personen = await prisma.person.findMany({
      where: { id: { in: personIds }, OR: rechte.map((recht) => personMitAngabenWhere(actor, recht)) },
      select: { id: true },
    })
    return new Set(personen.map(({ id }) => id))
  }
  const [gesundheit, kontakt] = await Promise.all([
    mitRecht(['gesundheit.ansehen']),
    mitRecht(['gesundheit.ansehen', 'personen.bearbeiten', 'anmeldungen.bearbeiten', 'exporte.adressen']),
  ])
  return (personId: string) => ({ gesundheit: gesundheit.has(personId), kontakt: kontakt.has(personId) })
}
