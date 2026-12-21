import http from './http'

export async function getNotifikasi({ belumDibaca, page, per_page } = {}) {
  const { data } = await http.get('/notifikasi', {
    params: {
      ...(belumDibaca ? { belumDibaca: 'true' } : {}),
      ...(page ? { page } : {}),
      ...(per_page ? { per_page } : {}),
    },
  })

  return {
    items: data?.data ?? [],
    meta: data?.meta ?? { belumDibaca: 0 },
  }
}

export async function markNotifRead(id) {
  const { data } = await http.post(
    `/notifikasi/${encodeURIComponent(id)}/baca`,
  )
  return data?.data ?? data
}