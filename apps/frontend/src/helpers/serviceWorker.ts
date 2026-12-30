import { ref } from 'vue'

import hintergrund from '@/assets/images/publicBg.webp'
import { useAssets } from '@/composables/useAssets'

/** Alle Dateien für die Tickets liegen auf dem Gerät */
export const offlineBereit = ref(false)

/**
 * Macht die App installierbar und die Tickets ohne Netz lesbar. Läuft erst nach der Anmeldung, wer nur eine
 * Marketingseite ansieht, bekommt nichts auf das Gerät.
 */
export async function einrichtenServiceWorker() {
  if (!('serviceWorker' in navigator)) return
  try {
    await navigator.serviceWorker.register('/sw.js')
    const { active } = await navigator.serviceWorker.ready
    // Diese Seiten gehen ohne Netz, auch wenn sie noch niemand geöffnet hat
    await Promise.all([
      import('@/views/Teilnehmende/StartView.vue'),
      import('@/views/Teilnehmende/TicketsView.vue'),
      import('@/views/Teilnehmende/ProgrammView.vue'),
    ])
    const bilder = [useAssets().logo, hintergrund].map((bild) => new URL(bild, window.location.origin).href)
    const dateien = performance.getEntriesByType('resource').map(({ name }) => name)
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => (offlineBereit.value = true)
    active?.postMessage({ dateien: [`${window.location.origin}/`, ...bilder, ...dateien] }, [port2])
  } catch {
    // Ohne Service Worker läuft die App wie bisher, nur nicht ohne Netz
  }
}
