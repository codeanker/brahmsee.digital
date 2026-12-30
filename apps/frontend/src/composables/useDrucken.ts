import { useEventListener } from '@vueuse/core'
import { nextTick, ref, type Ref } from 'vue'

/** Baut eine Druckseite auf, öffnet den Druckdialog und räumt sie danach wieder ab */
export function useDrucken<T extends string = 'seite'>() {
  const druckt = ref<T>() as Ref<T | undefined>
  useEventListener(window, 'afterprint', () => (druckt.value = undefined))
  async function drucken(seite: T) {
    druckt.value = seite
    await nextTick()
    // Das Maskottchen muss geladen sein, sonst fehlt es auf dem Papier
    await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>('.druckseite img'), (img) => img.decode().catch(() => undefined)))
    window.print()
  }
  return { druckt, drucken }
}
