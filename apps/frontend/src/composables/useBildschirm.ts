import { useMediaQuery } from '@vueuse/core'
import { computed } from 'vue'

const abTablet = useMediaQuery('(min-width: 768px)')
/** Entspricht `2xl` */
const abBreit = useMediaQuery('(min-width: 1536px)')
const abSchreibtisch = useMediaQuery('(min-width: 1024px)')

/** Dieselben Grenzen wie `md` und `lg` in Tailwind. Auf Papier gilt immer die breite Ansicht. */
export function useBildschirm() {
  return {
    istSmartphone: computed(() => !abTablet.value),
    istBreit: abBreit,
    istTablet: computed(() => abTablet.value && !abSchreibtisch.value),
  }
}
