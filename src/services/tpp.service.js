import http from './http'

export async function getRingkasan(periode) {
  const { data } = await http.get('/tpp/ringkasan', {
    params: periode ? { periode } : undefined,
  })
  return { ...data?.data, meta: data?.meta }
}

export async function getEstimasi(periode) {
  const { data } = await http.get('/tpp/estimasi', {
    params: periode ? { periode } : undefined,
  })
  return { ...data?.data, meta: data?.meta }
}

export async function getRiwayat({ tahun, filter, page, per_page } = {}) {
  const { data } = await http.get('/tpp/riwayat', {
    params: {
      ...(tahun ? { tahun } : {}),
      ...(filter && filter !== 'all' ? { filter } : {}),
      ...(page ? { page } : {}),
      ...(per_page ? { per_page } : {}),
    },
  })

  return { ...data?.data, meta: data?.meta }
}

export async function getPeriode(periode, { kategori } = {}) {
  const { data } = await http.get(`/tpp/${encodeURIComponent(periode)}`, {
    params: kategori ? { kategori } : undefined,
  })
  return data?.data ?? data
}
