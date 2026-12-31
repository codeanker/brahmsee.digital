import { autoUpdate, flip, offset, size, useFloating, type MaybeElement } from '@floating-ui/vue'
import type { Ref } from 'vue'

/** Legt eine Auswahlliste über alles andere, damit sie in einem Fenster oder einer Tabelle nicht abgeschnitten wird */
export function useSchwebeliste(feld: Readonly<Ref<MaybeElement<HTMLElement>>>, liste: Readonly<Ref<MaybeElement<HTMLElement>>>, hoehe: number) {
  const { floatingStyles } = useFloating(feld, liste, {
    strategy: 'fixed',
    placement: 'bottom-start',
    transform: false,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(6),
      flip({ padding: 8 }),
      size({
        padding: 8,
        apply({ availableHeight, availableWidth, rects, elements }) {
          Object.assign(elements.floating.style, {
            minWidth: `${rects.reference.width}px`,
            maxWidth: `${Math.max(rects.reference.width, availableWidth)}px`,
            maxHeight: `${Math.min(hoehe, availableHeight)}px`,
          })
        },
      }),
    ],
  })
  return floatingStyles
}
