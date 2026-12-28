import http from './http'

export async function getRingkasan(periode) {
  const { data } = await http.get('/tpp/ringkasan', {
    params: periode ? { periode } : undefined,
  })
  return { ...data?.data, meta: data?.meta }
}

function periodeBerjalan() {
  const now = new Date()
  const bulan = String(now.getMonth() + 1).padStart(2, '0')
  return `${now.getFullYear()}-${bulan}`
}

export async function getEstimasi(periode) {
  const { data } = await http.get('/tpp/estimasi', {
    params: { periode: periode || periodeBerjalan() },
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

export async function getSlip(periode) {
  const { data } = await http.get(
    `/tpp/${encodeURIComponent(periode)}/slip`,
  )
  return data?.data ?? data
}

export async function downloadSlipPdf(periode) {
  const response = await http.get(
    `/tpp/${encodeURIComponent(periode)}/slip/pdf`,
    { responseType: 'blob' },
  )

  const disposition = response.headers['content-disposition'] || ''
  const match = /filename="?([^";]+)"?/.exec(disposition)
  const filename = match?.[1] || `slip-tpp-${periode}.pdf`
  const url = URL.createObjectURL(response.data)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()

  setTimeout(() => URL.revokeObjectURL(url), 1000)

  return filename
}