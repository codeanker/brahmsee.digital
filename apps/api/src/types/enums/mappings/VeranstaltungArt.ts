import { VeranstaltungArt } from '@prisma/client'

import { defineEnumMapping } from '../defineEnumMapping.js'

export const VeranstaltungArtMapping = defineEnumMapping<VeranstaltungArt>({
  KINDER_FAMILIEN: { human: 'Kinder und Familien' },
  JUGEND: { human: 'Jugend' },
  CREW: { human: 'CREW' },
  LEHRGANG: { human: 'Lehrgang' },
  VERBAND: { human: 'Verband' },
  SONSTIGE: { human: 'Sonstige' },
})

export { type VeranstaltungArt }
