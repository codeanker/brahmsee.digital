// Hält die Dateien der App bereit, damit Tickets auch ohne Netz aufgehen. Antworten der API kommen nie in diesen
// Speicher: Er gehört dem Gerät, nicht dem Konto. Die Daten der Tickets speichert die App selbst, siehe offlineKopie.ts.
const speicher = 'app-v1'
const hoechstens = 800
// Der Server nennt `Vary: Origin`, die Dateien der App sind aber für jede Anfrage gleich
const suche = { ignoreVary: true }

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  const aufraeumen = async () => {
    const namen = await caches.keys()
    await Promise.all(namen.filter((name) => name !== speicher).map((name) => caches.delete(name)))
    await self.clients.claim()
  }
  event.waitUntil(aufraeumen())
})

const gehoertZurApp = (url) =>
  url.origin === self.location.origin && !url.pathname.startsWith('/api') && url.pathname !== '/sw.js'

async function ablegen(schluessel, antwort) {
  const cache = await caches.open(speicher)
  await cache.put(schluessel, antwort)
  // Die ältesten zuerst, neue Versionen der App bringen neue Dateinamen mit
  const alle = await cache.keys()
  await Promise.all(alle.slice(0, Math.max(0, alle.length - hoechstens)).map((alt) => cache.delete(alt)))
}

async function ausliefern(request) {
  const url = new URL(request.url)
  // Jede Adresse der App liefert dieselbe Seite
  const schluessel = request.mode === 'navigate' ? '/' : request
  // Der Name enthält eine Prüfsumme, der Inhalt ändert sich nie
  if (url.pathname.startsWith('/assets/')) {
    const vorhanden = await caches.match(schluessel, suche)
    if (vorhanden) return vorhanden
  }
  try {
    const antwort = await fetch(request)
    if (antwort.ok && antwort.type === 'basic') await ablegen(schluessel, antwort.clone())
    return antwort
  } catch (error) {
    const vorhanden = await caches.match(schluessel, suche)
    if (vorhanden) return vorhanden
    throw error
  }
}

self.addEventListener('fetch', (event) => {
  if (event.request.method === 'GET' && gehoertZurApp(new URL(event.request.url))) {
    event.respondWith(ausliefern(event.request))
  }
})

// Was vor dem ersten Start dieses Skripts geladen wurde, meldet die App nach
self.addEventListener('message', (event) => {
  const nachladen = async () => {
    const cache = await caches.open(speicher)
    const fehlend = []
    for (const adresse of event.data.dateien) {
      if (gehoertZurApp(new URL(adresse)) && !(await cache.match(adresse, suche))) fehlend.push(adresse)
    }
    await Promise.allSettled(fehlend.map((adresse) => cache.add(adresse)))
    event.ports[0]?.postMessage('fertig')
  }
  event.waitUntil(nachladen())
})
