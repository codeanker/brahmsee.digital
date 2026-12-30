import carrotRegular from '@/assets/images/icons/carrot-regular.svg'
import seedlingRegular from '@/assets/images/icons/seedling-regular.svg'
import steakRegular from '@/assets/images/icons/steak-regular.svg'
import type { EssgewohnheitMapping } from '@codeanker/api'

export type Essgewohnheit = keyof typeof EssgewohnheitMapping

export const essgewohnheitIcons: Record<Essgewohnheit, string> = {
  OMNIVOR: steakRegular,
  VEGETARISCH: carrotRegular,
  VEGAN: seedlingRegular,
}
