import http from './http'

export async function getKontak() {
  const { data } = await http.get('/bantuan/kontak')
  return data?.data ?? data
}

export async function getFaq() {
  const { data } = await http.get('/bantuan/faq')
  const payload = data?.data ?? data
  return {
    faq: payload?.faq ?? [],
    istilah: payload?.istilah ?? [],
  }
}