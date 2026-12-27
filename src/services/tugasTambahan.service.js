import http from './http'

export async function getTugasTambahan({ status, page, per_page } = {}) {
  const { data } = await http.get('/tugas-tambahan', {
    params: {
      ...(status ? { status } : {}),
      ...(page ? { page } : {}),
      ...(per_page ? { per_page } : {}),
    },
  })

  return {
    items: data?.data ?? [],
    meta: data?.meta ?? { total: 0, belumSelesai: 0 },
  }
}

export async function getTugasTambahanDetail(id) {
  const { data } = await http.get(
    `/tugas-tambahan/${encodeURIComponent(id)}`,
  )
  return data?.data ?? data
}
