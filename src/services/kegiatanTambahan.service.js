import http from './http'

export async function getKegiatanTambahan(bulan) {
  const { data } = await http.get('/kegiatan-tambahan', {
    params: bulan ? { bulan } : {},
    headers: { Accept: '*/*' },
  })

  return {
    items: data?.data ?? [],
    meta: data?.meta ?? { filter: { bulan }, total: 0 },
  }
}
