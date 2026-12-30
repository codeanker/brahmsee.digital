const key = 'jwt'

export function getJwt() {
  return sessionStorage.getItem(key) ?? localStorage.getItem(key)
}

/** Ohne `bleiben` endet die Sitzung mit dem Schließen des Tabs */
export function saveJwt(jwt: string, bleiben = true) {
  clearJwt()
  ;(bleiben ? localStorage : sessionStorage).setItem(key, jwt)
}

export function clearJwt() {
  sessionStorage.removeItem(key)
  localStorage.removeItem(key)
}
