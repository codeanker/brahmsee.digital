import { RaumArt } from '@prisma/client'

import { defineEnumMapping } from '../defineEnumMapping.js'

export const RaumArtMapping = defineEnumMapping<RaumArt>({
  ZIMMER: { human: 'Zimmer' },
  HUETTE: { human: 'Hütte' },
  EINZELHUETTE: { human: 'Einzelhütte' },
  ZELT: { human: 'Zelt' },
})

export { type RaumArt }
