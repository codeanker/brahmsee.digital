const key = 'jwt'
const kopieKey = 'offlineKopie'

export function getJwt() {
  return sessionStorage.getItem(key) ?? localStorage.getItem(key)
}

/** Ohne `bleiben` endet die Sitzung mit dem Schließen des Tabs */
export function saveJwt(jwt: string, bleiben = true) {
  clearJwt()
  ;(bleiben ? localStorage : sessionStorage).setItem(key, jwt)
}

export function clearJwt() {
  for (const speicher of [sessionStorage, localStorage]) {
    speicher.removeItem(key)
    speicher.removeItem(kopieKey)
  }
}

/** Liegt neben dem Zugang und verschwindet mit ihm, beim Abmelden und beim Schließen des Tabs ohne `bleiben` */
export function saveOfflineKopie(kopie: string | undefined) {
  const speicher = sessionStorage.getItem(key) === null ? localStorage : sessionStorage
  if (kopie === undefined || speicher.getItem(key) === null) speicher.removeItem(kopieKey)
  else speicher.setItem(kopieKey, kopie)
}

export function getOfflineKopie() {
  return sessionStorage.getItem(kopieKey) ?? localStorage.getItem(kopieKey)
}

const geraetKey = 'geraet'

/** Kennung, mit der der Login hier eine Zeit lang keinen zweiten Faktor verlangt. Sie bleibt beim Abmelden bestehen. */
export const getGeraet = () => localStorage.getItem(geraetKey) ?? undefined
export const saveGeraet = (geraet: string) => localStorage.setItem(geraetKey, geraet)
