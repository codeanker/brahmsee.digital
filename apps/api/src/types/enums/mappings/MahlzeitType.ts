import { MahlzeitType } from '@prisma/client'

import { defineEnumMapping } from '../defineEnumMapping.js'

export const MahlzeitTypeMapping = defineEnumMapping<MahlzeitType>({
  FRUEHSTUECK: { human: 'Frühstück' },
  MITTAGESSEN: { human: 'Mittagessen' },
  ABENDESSEN: { human: 'Abendessen' },
})

export { type MahlzeitType }
