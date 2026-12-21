import http from './http'

const SSO_URL =
  import.meta.env.VITE_SSO_URL ||
  'https://sso-bkpsdm.gorontalokab.go.id/login?client_id=tpp'

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

export function isMockApi() {
  return import.meta.env.DEV && /localhost|127\.0\.0\.1/.test(API_BASE)
}

export function redirectToSso() {
  window.location.assign(SSO_URL)
}

export async function fetchLoginInfo() {
  const { data } = await http.get('/login/info')
  return data
}

export async function devLogin() {
  const { data } = await http.post('/auth/dev-login')
  return data?.data ?? data
}
