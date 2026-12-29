import http from './http'

export async function getHealth() {
  const { data } = await http.get('/health')
  return data?.data ?? data
}

export async function getAppInfo() {
  const { data } = await http.get('/app/info')
  return data?.data ?? data
}

export async function getProfil() {
  const { data } = await http.get('/profil')
  return data?.data ?? data
}

export async function getLoginInfo() {
  const { data } = await http.get('/login/info')
  const payload = data?.data ?? data
  return payload?.user ?? payload
}