import { iscClientId, iscPasswort, iscPersonen } from './isc'

/**
 * Legt für den Lauf einen eigenen Realm an und entfernt ihn danach wieder.
 * Der Keycloak läuft nur in Entwicklung und CI, sein Zugang steht in docker-compose-services.yml.
 */
export default async function () {
  const url = process.env.E2E_KEYCLOAK_URL
  const realm = process.env.E2E_KEYCLOAK_REALM

  async function adminFetch(path: string, method: string, body?: object) {
    const login = await fetch(`${url}/realms/master/protocol/openid-connect/token`, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username: 'admin', password: 'admin' }),
    })
    const { access_token } = (await login.json()) as { access_token: string }
    const response = await fetch(`${url}/admin/realms${path}`, {
      method,
      headers: { authorization: `Bearer ${access_token}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    })
    if (!response.ok) throw new Error(`Keycloak antwortet auf ${method} ${path} mit ${response.status}`)
  }

  await adminFetch('', 'POST', {
    realm,
    enabled: true,
    sslRequired: 'none',
    clients: [
      { clientId: iscClientId, publicClient: true, redirectUris: ['https://localhost:8181/*'], standardFlowEnabled: true },
    ],
    users: Object.values(iscPersonen).map((person) => ({
      ...person,
      enabled: true,
      emailVerified: true,
      credentials: [{ type: 'password', value: iscPasswort, temporary: false }],
    })),
  })

  return () => adminFetch(`/${realm}`, 'DELETE')
}
