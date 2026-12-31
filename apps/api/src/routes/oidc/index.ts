import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { HTTPException } from 'hono/http-exception'
import * as oauth from 'oauth4webapi'
import { z } from 'zod'
import { signAccount } from '../../authentication.js'
import config from '../../config.js'
import prisma from '../../prisma.js'
import { makeApp } from '../../util/make-app.js'
import { findAccountByEmail } from '../../services/authentication/loginCode.js'

export const oidcRouter = makeApp()

const algorithm: oauth.DiscoveryRequestOptions['algorithm'] = 'oidc'
const ZProfile = z.object({
  sub: z.string(),
  preferred_username: z.string(),
  email: z.string().email(),
  given_name: z.string(),
  family_name: z.string(),
})

oidcRouter.get('/dlrg/callback', async (c) => {
  const issuer = new URL(config.authentication.dlrg.issuer)
  const discoveryRequestResponse = await oauth.discoveryRequest(issuer, {
    algorithm,
    [oauth.allowInsecureRequests]: config.authentication.dlrg.allowInsecure,
  })
  const as = await oauth.processDiscoveryResponse(issuer, discoveryRequestResponse)
  const client: oauth.Client = { client_id: config.authentication.dlrg.clientId }
  const clientAuth =
    config.authentication.dlrg.clientSecret === undefined
      ? oauth.None()
      : oauth.ClientSecretPost(config.authentication.dlrg.clientSecret)
  const redirect_uri = `${config.clientUrl}/api/connect/dlrg/callback`
  const currentUrl: URL = new URL(c.req.url, config.clientUrl)
  const params = oauth.validateAuthResponse(as, client, currentUrl)

  const code_verifier = getCookie(c, 'code_verifier')
  if (!code_verifier) {
    deleteCookie(c, 'code_verifier')
    throw new HTTPException(400)
  }
  const nonce = getCookie(c, 'nonce')
  if (!nonce) {
    deleteCookie(c, 'nonce')
    throw new HTTPException(400)
  }

  const response = await oauth.authorizationCodeGrantRequest(
    as,
    client,
    clientAuth,
    params,
    redirect_uri,
    code_verifier,
    {
      [oauth.allowInsecureRequests]: config.authentication.dlrg.allowInsecure,
    }
  )

  const result = await oauth.processAuthorizationCodeResponse(as, client, response, {
    expectedNonce: nonce,
    requireIdToken: true,
  })
  // const claims = oauth.getValidatedIdTokenClaims(result)
  const userInfoResponse = await fetch(as.userinfo_endpoint!, {
    headers: {
      Authorization: `Bearer ${result.access_token}`,
    },
  })
  const profileRaw = (await userInfoResponse.json()) as Record<string, unknown>
  const profile = ZProfile.parse(profileRaw)
  const { account, fehler } = await findOrCreateAccount(profile)

  const redirectUri = new URL('/login/verwaltung', config.clientUrl)
  if (account === undefined) {
    redirectUri.searchParams.set('fehler', fehler)
  } else {
    // Das Fragment bleibt im Browser und landet in keinem Serverprotokoll
    redirectUri.hash = new URLSearchParams({ jwt: signAccount(account) }).toString()
  }
  return c.redirect(redirectUri)
})

oidcRouter.get('/dlrg/login', async (c) => {
  const issuer = new URL(config.authentication.dlrg.issuer)
  const code_challenge_method = 'S256'
  const code_verifier = oauth.generateRandomCodeVerifier()
  const code_challenge = await oauth.calculatePKCECodeChallenge(code_verifier)

  const discoveryRequestResponse = await oauth.discoveryRequest(issuer, {
    algorithm,
    [oauth.allowInsecureRequests]: config.authentication.dlrg.allowInsecure,
  })
  const as = await oauth.processDiscoveryResponse(issuer, discoveryRequestResponse)
  const authorizationUrl = new URL(as.authorization_endpoint!)

  // Nur hinterlegte Adressen und die eigene. Hinter einem HTTP/2-Proxy fehlt der ursprüngliche Host.
  const host = c.req.header('Host')?.trim().toLowerCase()
  const redirectUri = new URL('/api/connect/dlrg/callback', (host && (await findHostname(host))) || config.clientUrl)
  const registerAs = c.req.query('as')?.trim()
  if (registerAs !== undefined && registerAs?.length > 0) {
    redirectUri.searchParams.set('as', registerAs)
  }

  authorizationUrl.searchParams.set('client_id', config.authentication.dlrg.clientId)
  authorizationUrl.searchParams.set('redirect_uri', redirectUri.toString())
  authorizationUrl.searchParams.set('response_type', 'code')
  authorizationUrl.searchParams.set('scope', 'openid profile email')
  authorizationUrl.searchParams.set('code_challenge', code_challenge)
  authorizationUrl.searchParams.set('code_challenge_method', code_challenge_method)

  setCookie(c, 'code_verifier', code_verifier, {
    httpOnly: true,
    secure: false,
  })

  const nonce = oauth.generateRandomNonce()
  authorizationUrl.searchParams.set('nonce', nonce)
  setCookie(c, 'nonce', nonce, {
    httpOnly: true,
    secure: false,
  })

  return c.redirect(authorizationUrl)
})

/** Findet die Adresse zu einem Host, der in der Verwaltung hinterlegt ist: als Name, mit Port oder als ganze URL. */
async function findHostname(requestHost: string) {
  const { host, hostname } = new URL(`http://${requestHost}`)
  const namen = [host, hostname]
  const treffer = await prisma.hostname.findFirst({
    where: { hostname: { in: namen.flatMap((name) => [name, `https://${name}`, `http://${name}`]) } },
  })
  if (treffer === null) return null
  return /^https?:\/\//.test(treffer.hostname) ? treffer.hostname : `https://${treffer.hostname}`
}

/**
 * Das ISC öffnet nur Konten der Verwaltung. Beim ersten Mal entsteht ein Konto ohne Rolle in der Verwaltung:
 * Es sieht nur die Seite, auf der es Zugriff auf eine Gliederung anfragt.
 */
export async function findOrCreateAccount(profile: z.infer<typeof ZProfile>) {
  const name = { firstname: profile.given_name, lastname: profile.family_name }
  const vorhanden = await prisma.account.findUnique({
    where: { dlrgOauthId: profile.sub },
    select: { id: true, zugang: true, status: true },
  })

  if (vorhanden === null) {
    // Ein vorhandenes Konto wird nicht allein wegen der gleichen Adresse mit dem ISC verbunden
    const gleicheAdresse = await findAccountByEmail(profile.email)
    if (gleicheAdresse !== null) {
      return { fehler: gleicheAdresse.zugang === 'TEILNEHMEND' ? 'teilnehmend' : 'adresse-vergeben' } as const
    }

    const account = await prisma.account.create({
      data: {
        dlrgOauthId: profile.sub,
        email: profile.email,
        role: 'USER',
        zugang: 'VERWALTUNG',
        status: 'AKTIV',
        activatedAt: new Date(),
        lastLoginAt: new Date(),
        person: { create: { ...name, email: profile.email, telefon: '' } },
      },
      select: { id: true, zugang: true, sitzung: true },
    })
    return { account } as const
  }

  if (vorhanden.zugang !== 'VERWALTUNG') return { fehler: 'teilnehmend' } as const
  if (vorhanden.status !== 'AKTIV') return { fehler: 'nicht-aktiv' } as const

  const account = await prisma.account.update({
    where: { id: vorhanden.id },
    data: { lastLoginAt: new Date(), person: { update: name } },
    select: { id: true, zugang: true, sitzung: true },
  })
  return { account } as const
}
