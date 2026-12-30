import { useRoute } from 'vue-router'

import type { SidebarChild } from './SidebarItems.vue'

/** Prüft, ob ein Menüpunkt zur geöffneten Seite gehört */
export function useIsCurrent() {
  const route = useRoute()

  return ({ route: target, activeFor = [] }: Pick<SidebarChild, 'route' | 'activeFor'>) =>
    route.matched.some(({ name }) => name === target.name || activeFor.includes(String(name)))
}
