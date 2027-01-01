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
    meta: data?.meta ?? { total: 0, belumSelesai: 0, perluDisposisi: 0 },
  }
}

export async function getTugasTambahanDetail(id) {
  const { data } = await http.get(
    `/tugas-tambahan/${encodeURIComponent(id)}`,
  )
  return data?.data ?? data
}

export async function getPenerimaDisposisi(tugasId, { q } = {}) {
  const { data } = await http.get('/tugas-tambahan/penerima-disposisi', {
    params: {
      ...(tugasId ? { tugasId } : {}),
      ...(q ? { q } : {}),
    },
  })

  return {
    items: Array.isArray(data?.data) ? data.data : [],
    meta: data?.meta ?? {
      total: 0,
      tugasId: tugasId ?? null,
      jumlahSekretaris: 0,
      jumlahKabid: 0,
    },
  }
}

export async function kirimDisposisi(
  id,
  { penerima, penerimaPegawaiIds, catatan } = {},
) {
  const { data } = await http.post(
    `/tugas-tambahan/${encodeURIComponent(id)}/disposisi`,
    { penerima, penerimaPegawaiIds, catatan },
  )
  return data?.data ?? data
}

export async function cariPegawaiPelaksana({
  q,
  eselon,
  page,
  per_page,
} = {}) {
  const { data } = await http.get('/pegawai', {
    params: {
      ...(q ? { q } : {}),
      ...(eselon ? { eselon } : {}),
      ...(page ? { page } : {}),
      ...(per_page ? { per_page } : {}),
    },
  })

  return {
    items: data?.data ?? [],
    meta: data?.meta ?? { total: 0 },
  }
}

export async function tetapkanPelaksana(id, pelaksanaIds = []) {
  const { data } = await http.put(
    `/tugas-tambahan/${encodeURIComponent(id)}/pelaksana`,
    { pelaksanaIds },
  )
  return data?.data ?? data
}

export async function kirimLaporan(id, { catatan, evidence = [] } = {}) {
  const body = new FormData()
  body.append('catatan', catatan ?? '')
  evidence.forEach((file) => {
    const berkas = file?.file ?? file
    if (berkas) body.append('evidence', berkas)
  })

  const { data } = await http.post(
    `/tugas-tambahan/${encodeURIComponent(id)}/laporan`,
    body,
  )
  return data?.data ?? data
}

export async function batalkanLaporan(id) {
  const { data } = await http.delete(
    `/tugas-tambahan/${encodeURIComponent(id)}/laporan`,
  )
  return data?.data ?? data
}
