const SSO_COOKIE_NAME = 'etpp_sso'
const CREDENTIAL_KEY = 'etpp_biometric_credential_id'

function cookieSuffix() {
  return window.location.protocol === 'https:' ? '; Secure' : ''
}

function readCookie(name) {
  const prefix = `${name}=`
  const entry = document.cookie
    .split('; ')
    .find((item) => item.startsWith(prefix))

  if (!entry) return null

  const value = entry.slice(prefix.length)
  return value ? decodeURIComponent(value) : null
}

function tokenMaxAge(token) {
  const payload = decodeJwt(token)

  if (!payload?.exp) return undefined

  return Math.floor(payload.exp - Date.now() / 1000)
}

export function decodeJwt(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((char) => '%' + ('00' + char.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    )
    return JSON.parse(json)
  } catch {
    return null
  }
}

export function getSsoToken() {
  return readCookie(SSO_COOKIE_NAME)
}

export function setSsoToken(token) {
  const maxAge = tokenMaxAge(token)
  const expires = typeof maxAge === 'number' ? `; Max-Age=${Math.max(0, maxAge)}` : ''

  document.cookie = `${SSO_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; SameSite=Lax${expires}${cookieSuffix()}`
}

export function clearSsoToken() {
  document.cookie = `${SSO_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${cookieSuffix()}`
}

export function getStoredCredentialId() {
  try {
    return localStorage.getItem(CREDENTIAL_KEY)
  } catch {
    return null
  }
}

export function setStoredCredentialId(credentialId) {
  try {
    localStorage.setItem(CREDENTIAL_KEY, credentialId)
  } catch {
    // Penyimpanan lokal tidak tersedia.
  }
}

export function clearStoredCredentialId() {
  try {
    localStorage.removeItem(CREDENTIAL_KEY)
  } catch {
    // Penyimpanan lokal tidak tersedia.
  }
}
