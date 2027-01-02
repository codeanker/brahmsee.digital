import { useId, watch, type Ref } from 'vue'

/**
 * Setzt eine SVG-Datei ins Dokument, nur dort übernimmt sie die Farben der Farbwelt. Dieselbe Zeichnung kann mehrmals
 * auf der Seite stehen, deshalb bekommen ihre Verläufe eigene Namen.
 */
export function useZeichnung(flaeche: Readonly<Ref<HTMLElement | null>>, laden: () => (() => Promise<string>) | undefined) {
  const kennung = useId()

  watch(
    [flaeche, laden],
    async ([ziel, datei], _, onCleanup) => {
      if (!ziel || !datei) return
      let veraltet = false
      onCleanup(() => (veraltet = true))
      const text = (await datei()).replace(/\b(id="|url\(#)([\w-]+)/g, `$1$2-${kennung}`)
      if (veraltet) return
      const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement
      svg.removeAttribute('width')
      svg.removeAttribute('height')
      ziel.replaceChildren(svg)
    },
    { immediate: true }
  )
}
