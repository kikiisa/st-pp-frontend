import http from './http'

const DEFAULT_SSO_LOGIN_URL = 'https://sso-bkpsdm.gorontalokab.go.id/login'
const DEFAULT_SSO_CLIENT_ID = 'sttpp'

export function buildSsoLoginUrl() {
  const loginUrl = import.meta.env.VITE_SSO_LOGIN_URL || DEFAULT_SSO_LOGIN_URL
  const clientId = import.meta.env.VITE_SSO_CLIENT_ID || DEFAULT_SSO_CLIENT_ID
  const redirectUri = import.meta.env.VITE_SSO_REDIRECT_URI || ''

  const url = new URL(loginUrl, window.location.origin)
  url.searchParams.set('client_id', clientId)

  if (redirectUri) {
    url.searchParams.set('redirect_uri', redirectUri)
  }

  return url.toString()
}

export function redirectToSso() {
  window.location.assign(buildSsoLoginUrl())
}

function stripHashToken(rawHash) {
  const clean = rawHash.replace(/^#/, '')

  if (!clean) return { hash: rawHash, token: null }

  const queryIndex = clean.indexOf('?')
  const pathPart = queryIndex >= 0 ? clean.slice(0, queryIndex) : ''
  const rawParams = queryIndex >= 0 ? clean.slice(queryIndex + 1) : clean
  const params = new URLSearchParams(rawParams)
  const token = params.get('token') || params.get('access_token')

  if (!token) return { hash: rawHash, token: null }

  params.delete('token')
  params.delete('access_token')

  const remaining = params.toString()
  let hash = ''

  if (queryIndex >= 0) {
    if (pathPart || remaining) {
      hash = `#${pathPart}${remaining ? `?${remaining}` : ''}`
    }
  } else if (remaining) {
    hash = `#${remaining}`
  }

  return { hash, token }
}

export function readSsoCallbackToken() {
  const url = new URL(window.location.href)
  let token = url.searchParams.get('token') || url.searchParams.get('access_token')

  if (token) {
    url.searchParams.delete('token')
    url.searchParams.delete('access_token')
  } else if (url.hash) {
    const result = stripHashToken(url.hash)
    token = result.token
    url.hash = result.hash
  }

  if (token) {
    window.history.replaceState(
      null,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    )
  }

  return token
}

export async function fetchUserInfo() {
  const { data } = await http.get('/user/info')
  return data?.data ?? data
}

export async function lockSession() {
  await http.post('/auth/session/lock')
}
