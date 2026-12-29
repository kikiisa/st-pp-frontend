const crypto = require('node:crypto')
const path = require('node:path')
const jsonServer = require('json-server')
const swaggerUi = require('swagger-ui-express')
const { buildOpenApi } = require('./openapi.cjs')
const { buildOpenApiPdf } = require('./pdf.cjs')

const server = jsonServer.create()
server.disable('x-powered-by')
const router = jsonServer.router(path.join(__dirname, 'db.json'))
const middlewares = jsonServer.defaults()
const db = router.db

const PORT = Number(process.env.PORT || 3001)
const SINKRON = '2026-12-12T08:12:00+08:00'
const SUMBER = ['SIMGAJI', 'SIMPEG']
const JWT_SECRET = process.env.JWT_SECRET || 'etpp-mock-secret'
const USIA_TOKEN_DETIK = 900
const ALFABET_ID = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const TUGAS_EVIDENCE_MAX_SIZE = 5 * 1024 * 1024
const TUGAS_MAX_UPLOAD = 50 * 1024 * 1024
const TUGAS_EVIDENCE_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}
const tugasEvidenceFiles = new Map()

server.use(middlewares)
server.use(jsonServer.bodyParser)
server.use((req, res, next) => {
  const requestId = req.get('x-request-id') || `req_${Date.now().toString(36)}`
  res.locals.requestId = requestId
  res.setHeader('X-Request-Id', requestId)
  res.setHeader('X-Content-Type-Options', 'nosniff')
  next()
})

function meta(extra = {}) {
  return { ...extra, sinkron: SINKRON, sumber: SUMBER }
}

function reply(res, data, extraMeta = {}) {
  res.json({
    data,
    meta: { ...meta(extraMeta), requestId: res.locals.requestId },
  })
}

function reject(res, status, code, message, details = null, headers = {}) {
  Object.entries(headers).forEach(([key, value]) => res.setHeader(key, value))
  res.status(status).json({
    error: { code, message, details },
  })
}

function round1(value) {
  return Math.round(value * 10) / 10
}

function nowIsoWib(date = new Date()) {
  const wib = new Date(date.getTime() + 8 * 60 * 60 * 1000)
  return wib.toISOString().replace(/\.\d{3}Z$/, '+08:00')
}

function newUlid() {
  const random = crypto.randomBytes(16)
  let time = Date.now()
  let ulid = ''

  for (let index = 0; index < 10; index += 1) {
    ulid = ALFABET_ID[time % 32] + ulid
    time = Math.floor(time / 32)
  }

  for (let index = 0; index < 16; index += 1) {
    ulid += ALFABET_ID[random[index] % 32]
  }

  return ulid
}

function newId(prefix) {
  return `${prefix}_${newUlid()}`
}

function base64UrlJson(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

function issueAccessToken(pegawai) {
  const now = Math.floor(Date.now() / 1000)
  const header = base64UrlJson({ alg: 'HS256', typ: 'JWT' })
  const payload = base64UrlJson({
    sub: pegawai.id,
    nip: String(pegawai.nip || '').replace(/\s+/g, ''),
    nama: pegawai.nama,
    metode: 'sso',
    iat: now,
    exp: now + USIA_TOKEN_DETIK,
  })
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url')

  return `${header}.${payload}.${signature}`
}

function verifyAccessToken(token) {
  const parts = String(token || '').split('.')

  if (parts.length !== 3) return null

  const [header, payload, signature] = parts
  const expected = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url')
  const signatureBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)

  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return null
  }

  try {
    const data = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    )

    if (data.exp && data.exp * 1000 <= Date.now()) return null

    return data
  } catch {
    return null
  }
}

function pegawaiById(id) {
  return db.get('pegawai').find({ id }).value()
}

function authenticate(req, res) {
  const [scheme, token] = (req.get('authorization') || '').split(' ')

  if (!/^Bearer$/i.test(scheme || '') || !token) {
    reject(res, 401, 'UNAUTHORIZED', 'Token autentikasi tidak ada atau tidak valid.')
    return null
  }

  const payload = verifyAccessToken(token)
  const orang = payload ? pegawaiById(payload.sub) : null

  if (!orang) {
    reject(res, 401, 'UNAUTHORIZED', 'Token tidak valid atau kedaluwarsa.')
    return null
  }

  return { pegawai: orang, payload }
}

function bodyObject(req) {
  return req.body &&
    typeof req.body === 'object' &&
    !Array.isArray(req.body)
    ? req.body
    : {}
}

function mockScenario(req) {
  return String(req.get('x-mock-scenario') || '').toLowerCase()
}

function clientIp(req) {
  const forwarded = req.get('x-forwarded-for')

  return (forwarded
    ? forwarded.split(',')[0].trim()
    : req.ip || req.socket?.remoteAddress || '127.0.0.1'
  ).replace(/^::ffff:/, '')
}

function auditView(item) {
  return {
    id: item.id,
    pegawaiId: item.pegawaiId ?? null,
    credentialId: item.credentialId ?? null,
    aksi: item.aksi,
    hasil: item.hasil,
    alamatIp: item.alamatIp ?? null,
    userAgent: item.userAgent ?? null,
    pesanKesalahan: item.pesanKesalahan ?? null,
    dibuatPada: item.dibuatPada,
  }
}

function addAudit({
  req,
  pegawaiId = null,
  credentialId = null,
  aksi,
  hasil,
  pesanKesalahan = null,
}) {
  const log = {
    id: newId('bal'),
    pegawaiId,
    credentialId,
    aksi,
    hasil,
    alamatIp: clientIp(req),
    userAgent: (req.get('user-agent') || '').slice(0, 255) || null,
    pesanKesalahan,
    dibuatPada: nowIsoWib(),
  }

  db.get('biometric_audit_logs').push(log).write()
  return log
}

function normalizeKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function pegawai() {
  return db.get('pegawai').value()[0]
}

function pegawaiSesi(req) {
  const [scheme, token] = (req.get('authorization') || '').split(' ')

  if (!/^Bearer$/i.test(scheme || '') || !token) {
    return pegawai()
  }

  const payload = verifyAccessToken(token)
  return (payload && pegawaiById(payload.sub)) || pegawai()
}

function daftarPegawai() {
  return db.get('pegawai').value()
}

function periodes() {
  return db.get('periode_tpp').value()
}

function findPeriode(param) {
  const key = normalizeKey(param)
  return periodes().find(
    (item) =>
      item.periode === param ||
      normalizeKey(item.label) === key ||
      normalizeKey(item.singkatan) === key,
  )
}

function genericKomponen(period) {
  const total = period.totalPotongan
  const disiplin = Math.round((total * 0.6) / 1000) * 1000
  const wajib = total - disiplin

  return [
    {
      kode: 'DISIPLIN_KINERJA',
      label: 'Pengurangan disiplin & kinerja',
      ringkasan: 'Akumulasi periode',
      nominal: disiplin,
      rincian:
        'Ringkasan potongan keterlambatan, pulang cepat, dan capaian kinerja pada periode ini.',
      dasarRegulasi: 'Ketentuan TPP instansi',
      kategori: 'disiplin_kinerja',
      meta: {},
    },
    {
      kode: 'WAJIB_PIHAK_KETIGA',
      label: 'Potongan wajib & pihak ketiga',
      ringkasan: 'Akumulasi periode',
      nominal: wajib,
      rincian:
        'Ringkasan potongan pajak dan pihak ketiga pada periode ini.',
      dasarRegulasi: 'Ketentuan perpajakan dan pihak ketiga',
      kategori: 'wajib_pihak_ketiga',
      meta: {},
    },
  ]
}

function komponenOf(period) {
  return Array.isArray(period.komponen) && period.komponen.length
    ? period.komponen
    : genericKomponen(period)
}

function komposisiOf(period) {
  if (period.komposisi) {
    return period.komposisi
  }

  const komponen = komponenOf(period)
  const disiplin = komponen
    .filter((item) => item.kategori === 'disiplin_kinerja')
    .reduce((total, item) => total + item.nominal, 0)
  const wajib = komponen
    .filter((item) => item.kategori === 'wajib_pihak_ketiga')
    .reduce((total, item) => total + item.nominal, 0)

  return {
    diterimaPersen: round1((period.tppBersih / period.paguMaksimal) * 100),
    disiplinKinerjaPersen: round1((disiplin / period.paguMaksimal) * 100),
    wajibPersen: round1((wajib / period.paguMaksimal) * 100),
  }
}

function ringkasanPotongan(period) {
  const komponen = komponenOf(period)
  const byCode = new Map(komponen.map((item) => [item.kode, item]))
  const preferred = [
    ['TERLAMBAT_PRESENSI', 'Terlambat presensi', '2 hari · 3 & 17 Nov'],
    ['CAPAIAN_SKP', 'Capaian SKP 92%', 'Di bawah target 100%'],
    ['PPH21', 'PPh 21', 'Tarif efektif 3,4%'],
  ]

  const items = preferred
    .map(([kode, label, detail]) => {
      const item = byCode.get(kode)
      if (!item) return null
      return {
        kode,
        label,
        detail,
        nominal: item.nominal,
        kategori: item.kategori,
      }
    })
    .filter(Boolean)

  if (items.length) {
    return items
  }

  return komponen.slice(0, 3).map((item) => ({
    kode: item.kode,
    label: item.label,
    detail: item.ringkasan,
    nominal: item.nominal,
    kategori: item.kategori,
  }))
}

function kategoriRincian(period) {
  return ['disiplin_kinerja', 'wajib_pihak_ketiga']
    .map((kode) => {
      const komponen = komponenOf(period).filter(
        (item) => item.kategori === kode,
      )
      if (!komponen.length) return null

      return {
        kode,
        label:
          kode === 'disiplin_kinerja'
            ? 'Pengurangan disiplin & kinerja'
            : 'Potongan wajib & pihak ketiga',
        subtotal: komponen.reduce((total, item) => total + item.nominal, 0),
        jumlahKomponen: komponen.length,
        komponen: komponen.map((item) => ({
          kode: item.kode,
          label: item.label,
          ringkasan: item.ringkasan,
          nominal: item.nominal,
          rincian: item.rincian,
          dasarRegulasi: item.dasarRegulasi,
          meta: item.meta || {},
        })),
      }
    })
    .filter(Boolean)
}

function periodToRingkasan(period) {
  const list = periodes()
  const index = list.findIndex((item) => item.id === period.id)
  const previous = index > 0 ? list[index - 1] : null
  const perubahanPersen = previous
    ? round1(((period.tppBersih - previous.tppBersih) / previous.tppBersih) * 100)
    : 0

  return {
    periode: period.periode,
    label: period.label,
    status: period.status,
    tanggalSalur: period.tanggalSalur,
    tppBersih: period.tppBersih,
    paguMaksimal: period.paguMaksimal,
    totalPotongan: period.totalPotongan,
    perubahanPersen,
    perubahanLabel: previous
      ? `${perubahanPersen < 0 ? '−' : '+'}${Math.abs(perubahanPersen).toLocaleString('id-ID')}% dari ${previous.label.replace(' 2026', '')}`
      : null,
    komposisi: komposisiOf(period),
    ringkasanPotongan: ringkasanPotongan(period),
    catatan: 'Termasuk pulang cepat & koperasi',
  }
}

function periodToEstimasi(period, orang = pegawai()) {
  const pagu = Number.isFinite(period.paguMaksimal) ? period.paguMaksimal : 0
  const capKinerja = 100
  const capAbsen = 83.5
  const capAbsenKegiatan = 100
  const nilaiKinerja = Math.round(pagu * 0.7 * (capKinerja / 100))
  const nilaiAbsen = Math.round(pagu * 0.25 * (capAbsen / 100))
  const nilaiKegiatan = Math.round(pagu * 0.05 * (capAbsenKegiatan / 100))
  const tppIndikator = nilaiKinerja + nilaiAbsen + nilaiKegiatan
  const bpjs = Math.round(tppIndikator * 0.01)
  const kebijakan = Math.round(pagu * 0.3)
  const pph = Math.round(tppIndikator * 0.05)
  const potDinamisDetail = [
    {
      nama: 'BPJS Kesehatan',
      label: '1%',
      amt: bpjs,
      tipe: 'persen',
      nilai: 1,
      dasar: 'bruto',
      idEselon: null,
      kelasJabatan: null,
      aturanTarif: 'umum',
    },
    {
      nama: 'Kebijakan',
      label: '30%',
      amt: kebijakan,
      tipe: 'persen',
      nilai: 30,
      dasar: 'pagu',
      idEselon: null,
      kelasJabatan: null,
      aturanTarif: 'umum',
    },
    {
      nama: 'PPh 21 (Estimasi)',
      label: '5%',
      amt: pph,
      tipe: 'persen',
      nilai: 5,
      dasar: 'bruto',
      idEselon: null,
      kelasJabatan: null,
      aturanTarif: 'umum',
    },
  ]
  const potDinamis = potDinamisDetail.reduce((total, item) => total + item.amt, 0)
  const tppBersih = tppIndikator - potDinamis
  const komponenPotongan = potDinamisDetail.map((item) => ({
    kode: 'DINAMIS',
    label: item.nama,
    detail: item.label,
    nominal: item.amt,
  }))
  const kategoriKomponen = potDinamisDetail.map((item) => ({
    kode: 'DINAMIS',
    label: item.nama,
    ringkasan: item.label,
    nominal: item.amt,
    rincian: null,
    dasarRegulasi: null,
    meta: null,
  }))
  const eselon = tugasEselonMeta(orang?.idEselon)

  return {
    id: period.id || `tpp_${String(period.periode).replace('-', '_')}`,
    periode: period.periode,
    label: period.label,
    singkatan: period.singkatan,
    status: 'estimasi',
    tanggalSalur: null,
    paguMaksimal: pagu,
    totalPotongan: potDinamis,
    tppBersih,
    estimasi: true,
    final: false,
    periodePerbup: {
      id: 1,
      nama: 'TPP Tahun 2026',
      nomorPerbup: 'Perbup No 12 Tahun 2026',
    },
    jabatan: orang?.jabatan || null,
    opd: null,
    idEselon:
      orang?.idEselon === null || orang?.idEselon === undefined
        ? null
        : String(orang.idEselon),
    eselon: eselon.short || null,
    rincian: {
      tppIndikator,
      indikator: [
        {
          nama: 'Kinerja (e-Kinerja)',
          kode: 'KINERJA',
          bobot: 70,
          cap: capKinerja,
          nilai: nilaiKinerja,
        },
        {
          nama: 'Absen / Disiplin Kerja',
          kode: 'ABSEN',
          bobot: 25,
          cap: capAbsen,
          nilai: nilaiAbsen,
        },
        {
          nama: 'Absen Kegiatan',
          kode: 'ABSEN-KEGIATAN',
          bobot: 5,
          cap: capAbsenKegiatan,
          nilai: nilaiKegiatan,
        },
      ],
      capKinerja,
      capAbsen,
      capAbsenKegiatan,
      absenKegiatan: {
        mode: 'bagi_rata',
        totalKegiatan: 0,
        hadir: 0,
        persenPerKegiatan: 0,
        perKegiatan: [],
      },
      absensi: {
        mode: 'rekap_sikap',
        totalPersen: round1(100 - capAbsen),
        capAbsen,
        totalPotonganSikap: round1(100 - capAbsen),
        hariKerja: 21,
      },
      potTugas: 0,
      tugasTerlambat: [],
      potTgr: 0,
      potDinamis,
      potDinamisDetail,
      komponenPotongan,
    },
    alasanDataKurang: [],
    peringatan: [],
    komposisi: {
      diterimaPersen: pagu ? round1((tppBersih / pagu) * 100) : 0,
      disiplinKinerjaPersen: 0,
      wajibPersen: pagu ? round1((potDinamis / pagu) * 100) : 0,
    },
    kategori: [
      {
        kode: 'wajib_pihak_ketiga',
        label: 'Potongan wajib & pihak ketiga',
        komponen: kategoriKomponen,
        subtotal: potDinamis,
        jumlahKomponen: kategoriKomponen.length,
      },
    ],
  }
}

function pagination(items, query, defaultPerPage) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
  const requested = Number.parseInt(query.per_page, 10) || defaultPerPage
  const perPage = Math.min(50, Math.max(1, requested))
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const start = (page - 1) * perPage

  return {
    items: items.slice(start, start + perPage),
    meta: {
      page,
      per_page: perPage,
      total,
      total_pages: totalPages,
    },
  }
}

function notifikasiView(item) {
  return {
    id: item.id,
    tipe: item.tipe,
    ikon: item.ikon,
    judul: item.judul,
    isi: item.isi,
    tanggal: item.tanggal,
    dibaca: item.dibaca,
    tautan: item.tautan,
    tone:
      item.tipe === 'warning'
        ? 'bg-danger-soft text-danger'
        : 'bg-brand-50 text-brand',
  }
}

function tugasStatus(task) {
  if (task.status === 'selesai' || task.laporan) return 'selesai'
  if (new Date(task.tenggatWaktu).getTime() < Date.now()) return 'terlambat'
  return 'belum_selesai'
}

function tugasRole(pegawai) {
  const eselon = Number(pegawai?.idEselon ?? pegawai?.id_eselon)
  if ([21, 22].includes(eselon)) return 'kadis'
  if (eselon === 31) return 'kabid'
  return 'pelaksana'
}

function tugasEselonMeta(value) {
  const eselon = Number(value)
  const meta = {
    21: { short: 'II.a', label: 'Eselon II.a (Sekda)' },
    22: { short: 'II.b', label: 'Eselon II.b (Asisten / Kepala OPD)' },
    31: { short: 'III', label: 'Eselon III.a / III.b (Kabag / Sekdis)' },
    41: { short: 'IV', label: 'Eselon IV.a / IV.b (Kasubag / Kasi)' },
    98: { short: 'JF 98', label: 'JF Penyetaraan / Khusus (98)' },
    99: { short: 'Pelaksana 99', label: 'Fungsional & Pelaksana (99)' },
  }[eselon]

  return meta || {
    short: Number.isFinite(eselon) ? String(eselon) : '',
    label: Number.isFinite(eselon) ? `Eselon ${eselon}` : 'Eselon tidak diketahui',
  }
}

function disposisiOf(task) {
  const disposisi = task.disposisi || {}
  const penerima = Array.isArray(disposisi.penerima)
    ? disposisi.penerima.filter((item) => ['sekretaris', 'kabid'].includes(item))
    : []

  return {
    diterimaKadis: Boolean(disposisi.diterimaKadis),
    penerima: [...new Set(penerima)],
    catatan: String(disposisi.catatan ?? task.catatanDisposisi ?? ''),
  }
}

function pelaksanaOf(task) {
  const items = Array.isArray(task.daftarPelaksana)
    ? task.daftarPelaksana
    : Array.isArray(task.pelaksana)
      ? task.pelaksana
      : []

  return items.map((orang) => {
    const ref = pegawaiById(orang.id)
    return {
      id: orang.id,
      nama: orang.nama || ref?.nama || '',
      nip: orang.nip || ref?.nip || null,
      jabatan: orang.jabatan || ref?.jabatan || null,
      eselonId: orang.eselonId ?? ref?.idEselon ?? null,
      persentase: Number(orang.persentase) || 5,
      status:
        orang.status ||
        (task.status === 'selesai' || task.laporan ? 'selesai' : 'proses'),
    }
  })
}

function bacaUkuranFile(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.round(value))
  }

  const match = String(value || '')
    .replace(',', '.')
    .match(/([\d.]+)\s*(B|KB|MB|GB)?/i)

  if (!match) return 0

  const jumlah = Number(match[1]) || 0
  const satuan = (match[2] || 'B').toUpperCase()
  const faktor = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 }

  return Math.round(jumlah * (faktor[satuan] || 1))
}

function ekstensiFile(namaFile) {
  const clean = String(namaFile || '').split('?')[0]
  const titik = clean.lastIndexOf('.')
  return titik >= 0 ? clean.slice(titik + 1).toLowerCase() : ''
}

function evidenceView(task, item, index) {
  const namaFile = item.namaFile || item.nama || `evidence-${index + 1}`
  const ekstensi = ekstensiFile(namaFile)
  const id = item.id || `${task.id}_evidence_${index + 1}`

  return {
    id,
    namaFile,
    tipeFile:
      item.tipeFile ||
      TUGAS_EVIDENCE_TYPES[ekstensi] ||
      'application/octet-stream',
    ukuran: bacaUkuranFile(item.ukuran),
    url:
      item.url && item.url !== '#'
        ? item.url
        : `/tugas-tambahan/${task.id}/evidence/${id}`,
  }
}

function laporanView(task) {
  const laporan = task.laporan
  if (!laporan) return null

  const catatan = String(laporan.catatan ?? laporan.ringkasanHasil ?? '')
  const waktuSelesai =
    laporan.waktuSelesai ?? laporan.tanggalSelesai ?? null
  const sumberEvidence = Array.isArray(laporan.evidence)
    ? laporan.evidence
    : laporan.bukti
      ? [laporan.bukti]
      : []
  const evidence = sumberEvidence.map((item, index) =>
    evidenceView(task, item, index),
  )

  return {
    catatan,
    waktuSelesai,
    evidence,
    ringkasanHasil: catatan,
    tanggalSelesai: waktuSelesai,
    bukti: evidence[0] || null,
    statusVerifikasi: laporan.statusVerifikasi || 'menunggu',
  }
}

function tugasRingkasView(task, pegawaiId) {
  const status = tugasStatus(task)
  const semuaPelaksana = pelaksanaOf(task)
  const peran = semuaPelaksana.find((item) => item.id === pegawaiId)

  return {
    id: task.id,
    kode: task.kode,
    judul: task.judul,
    ringkasan: task.ringkasan || task.deskripsi || '',
    opd: task.opd,
    bidang: task.bidang,
    prioritas: task.prioritas,
    tanggalMulai: task.tanggalMulai,
    tenggatWaktu: task.tenggatWaktu,
    status,
    disposisi: disposisiOf(task),
    peranSaya: peran?.jabatan || null,
    jumlahPelaksana: semuaPelaksana.length,
    daftarPelaksana: semuaPelaksana.map(({ status: statusOrang, ...orang }) => ({
      ...orang,
      status: statusOrang,
    })),
    laporan: laporanView(task),
  }
}

function tugasDetailView(task, pegawaiId) {
  const status = tugasStatus(task)
  const ringkasan = tugasRingkasView(task, pegawaiId)
  const semuaPelaksana = pelaksanaOf(task)
  const disposisi = disposisiOf(task)
  const lampiran = task.lampiran
    ? {
        ...task.lampiran,
        url:
          task.lampiran.url && task.lampiran.url !== '#'
            ? task.lampiran.url
            : `/tugas-tambahan/${task.id}/lampiran`,
      }
    : null

  return {
    ...ringkasan,
    deskripsi: task.deskripsi || task.ringkasan || '',
    catatanDisposisi: disposisi.catatan || null,
    lampiran,
    kaban: task.kaban,
    sekretaris: task.sekretaris,
    kabid: task.kabid,
    pelaksana: semuaPelaksana.map((item) => ({
      ...item,
      saya: item.id === pegawaiId,
    })),
    statusPemotongan:
      status === 'selesai'
        ? 'tidak_berlaku'
        : status === 'terlambat'
          ? 'berlaku'
          : 'bersyarat',
    pemotongan: [
      {
        urutan: 1,
        jabatan: 'Kaban / Kadis',
        nama: task.kaban?.nama || null,
        nip: task.kaban?.nip || null,
        persentase: task.kaban?.persentase ?? 15,
      },
      {
        urutan: 2,
        jabatan: 'Sekretaris',
        nama: task.sekretaris?.nama || null,
        nip: task.sekretaris?.nip || null,
        persentase: task.sekretaris?.persentase ?? 10,
      },
      {
        urutan: 3,
        jabatan: 'Kabid',
        nama: task.kabid?.nama || null,
        nip: task.kabid?.nip || null,
        persentase: task.kabid?.persentase ?? 10,
      },
      {
        urutan: 4,
        jabatan: 'Pelaksana',
        nama: semuaPelaksana.map((item) => item.nama).join(', '),
        nip: null,
        daftar: semuaPelaksana.map((item) => ({
          id: item.id,
          nama: item.nama,
          nip: item.nip,
          saya: item.id === pegawaiId,
        })),
        persentase: semuaPelaksana[0]?.persentase ?? 5,
      },
    ],
  }
}

function tugasDapatDiakses(task, pegawai) {
  const role = tugasRole(pegawai)

  if (role === 'kadis') return true
  if (role === 'kabid') return disposisiOf(task).diterimaKadis
  return pelaksanaOf(task).some((item) => item.id === pegawai.id)
}

function cariTugas(id) {
  return db.get('tugas_tambahan').find({ id }).value()
}

function simpanTugas(task) {
  db.get('tugas_tambahan').find({ id: task.id }).assign(task).write()
}

function bacaBodyMentah(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    let tooLarge = false

    req.on('data', (chunk) => {
      total += chunk.length
      if (total > limit) {
        tooLarge = true
        chunks.length = 0
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () =>
      resolve({ buffer: Buffer.concat(chunks), tooLarge, total }),
    )
    req.on('error', reject)
  })
}

function parseMultipart(buffer, boundary) {
  const delimiter = Buffer.from(`--${boundary}`)
  const parts = []
  let start = 0
  let index = buffer.indexOf(delimiter)

  while (index !== -1) {
    parts.push(buffer.slice(start, index))
    start = index + delimiter.length
    index = buffer.indexOf(delimiter, start)
  }
  parts.push(buffer.slice(start))

  const fields = {}
  const files = []

  for (let i = 1; i < parts.length; i += 1) {
    let part = parts[i]

    if (part.slice(0, 2).toString() === '--') break
    if (part.slice(0, 2).toString() === '\r\n') part = part.slice(2)
    if (part.slice(-2).toString() === '\r\n') part = part.slice(0, -2)

    const separator = part.indexOf(Buffer.from('\r\n\r\n'))
    if (separator < 0) continue

    const header = part.slice(0, separator).toString('utf8')
    const data = part.slice(separator + 4)
    const namaField = /name="([^"]*)"/i.exec(header)?.[1] || ''
    const namaFile = /filename="([^"]*)"/i.exec(header)?.[1]
    const tipeFile =
      /content-type:\s*([^\r\n]+)/i.exec(header)?.[1]?.trim() ||
      'application/octet-stream'

    if (namaFile !== undefined) {
      files.push({
        fieldname: namaField,
        filename: path.basename(namaFile) || 'evidence',
        contentType: tipeFile,
        data,
      })
    } else if (namaField) {
      fields[namaField] = data.toString('utf8')
    }
  }

  return { fields, files }
}

function namaFileAman(value) {
  return path
    .basename(String(value || 'evidence'))
    .replace(/[\r\n"]/g, '_')
}


function slugDate(value) {
  return String(value || '').replace(/-/g, '')
}

function buildSlip(period) {
  const orang = pegawai()
  const komponen = komponenOf(period)
  const kategori = ['disiplin_kinerja', 'wajib_pihak_ketiga']
    .map((kode, index) => {
      const items = komponen.filter((item) => item.kategori === kode)
      if (!items.length) return null

      return {
        kode,
        label:
          index === 0
            ? 'A · Pengurangan Disiplin & Kinerja'
            : 'B · Potongan Wajib & Pihak Ketiga',
        subtotal: items.reduce((total, item) => total + item.nominal, 0),
        komponen: items.map((item) => ({
          label: `${item.label} · ${item.ringkasan}`,
          nominal: item.nominal,
        })),
      }
    })
    .filter(Boolean)

  const bulan = period.periode.split('-')[1]
  const kodeVerifikasi = `ETPP-${bulan}${period.periode.split('-')[0].slice(-2)}-${orang.inisial}-${period.tppBersih}`

  return {
    instansi: {
      pemerintah: orang.instansi,
      unit: orang.unitKerja,
    },
    pegawai: {
      nama: orang.nama,
      nip: orang.nip,
      jabatan: orang.jabatan,
      unitKerja: orang.unitKerja,
    },
    periode: period.periode,
    label: period.label,
    paguMaksimal: period.paguMaksimal,
    kategori,
    tppBersih: period.tppBersih,
    tanggalTransfer: period.tanggalSalur,
    kodeVerifikasi,
    penandatangan: {
      bendaharaPengeluaran: null,
      penerima: orang.nama.replace(/,.*$/, ''),
    },
    catatan:
      'Dokumen bersifat informasi. Dokumen pembayaran resmi diterbitkan oleh bendahara pengeluaran.',
  }
}


function round4(value) {
  return Math.round(value * 10000) / 10000
}

function findCredential(pegawaiId, metode = 'perangkat') {
  return db
    .get('biometric_credentials')
    .find({ pegawaiId, metode })
    .value()
}

function deviceCredentialView(item) {
  return {
    id: item.id,
    pegawaiId: item.pegawaiId,
    metode: item.metode,
    credentialId: item.credentialId,
    status: item.status,
    perangkat: item.perangkat,
    terdaftarPada: item.terdaftarPada,
    diperbaruiPada: item.diperbaruiPada,
  }
}

server.post('/auth/biometric/device/register', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return
  const body = bodyObject(req)
  if (body.metode !== 'perangkat' || typeof body.credentialId !== 'string' || !body.credentialId) {
    return reject(res, 400, 'VALIDATION_ERROR', 'Credential biometrik perangkat tidak valid.')
  }

  const existing = findCredential(auth.pegawai.id, 'perangkat')
  if (existing && existing.status === 'aktif' && body.timpa !== true) {
    return reject(res, 409, 'BIOMETRIC_ALREADY_REGISTERED', 'Biometrik perangkat sudah terdaftar.')
  }

  const now = nowIsoWib()
  const credential = existing || {
    id: newId('bio'), pegawaiId: auth.pegawai.id, metode: 'perangkat', terdaftarPada: now,
  }
  Object.assign(credential, {
    credentialId: body.credentialId,
    publicKey: body.publicKey || null,
    perangkat: body.perangkat || {}, status: 'aktif', diperbaruiPada: now, dicabutPada: null,
  })
  if (existing) db.get('biometric_credentials').find({ id: existing.id }).assign(credential).write()
  else db.get('biometric_credentials').push(credential).write()
  addAudit({ req, pegawaiId: auth.pegawai.id, credentialId: credential.id, aksi: existing ? 'daftar_ulang' : 'daftar', hasil: 'berhasil' })
  res.status(201)
  return reply(res, deviceCredentialView(credential))
})

server.post('/auth/dev-login', (req, res) => {
  const body = bodyObject(req)
  const pegawaiId = body.pegawaiId || req.query.pegawaiId
  const idEselon = body.idEselon || req.query.idEselon
  const orang = pegawaiId
    ? pegawaiById(String(pegawaiId))
    : idEselon
      ? daftarPegawai().find(
          (item) => String(item.idEselon) === String(idEselon),
        )
      : pegawai()

  if (!orang) {
    return reject(
      res,
      404,
      'PEGAWAI_NOT_FOUND',
      'Pegawai untuk sesi pengembangan tidak ditemukan.',
    )
  }

  const accessToken = issueAccessToken(orang)
  const refreshToken = crypto.randomBytes(32).toString('base64url')

  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Pragma', 'no-cache')
  return reply(res, {
    accessToken,
    refreshToken,
    tokenType: 'Bearer',
    expiresIn: USIA_TOKEN_DETIK,
    matchScore: null,
    pegawai: {
      id: orang.id,
      nip: String(orang.nip || '').replace(/\s+/g, ''),
      nama: orang.nama,
      idEselon: orang.idEselon,
    },
  })
})

server.post('/auth/session/lock', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  res.setHeader('Cache-Control', 'no-store')
  res.status(204).end()
})

server.get('/user/info', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  res.setHeader('Cache-Control', 'no-store')
  return reply(res, {
    ...auth.pegawai,
    atribut: {
      statusAktif: true,
      warna: 'ok',
    },
  })
})

server.post('/auth/biometric/device/check', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const body = bodyObject(req)
  if (typeof body.credentialId !== 'string' || body.credentialId.length < 8) {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      'Credential biometrik perangkat tidak valid.',
    )
  }

  const credential = findCredential(auth.pegawai.id)
  const terdaftar = Boolean(credential && credential.status === 'aktif')
  const perangkatSesuai =
    terdaftar && credential.credentialId === body.credentialId

  res.setHeader('Cache-Control', 'no-store')
  return reply(res, {
    terdaftar,
    perangkatSesuai,
    perluDaftar: !perangkatSesuai,
  })
})

server.post('/auth/biometric/challenge', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const body = bodyObject(req)
  if (typeof body.credentialId !== 'string' || body.credentialId.length < 8) {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      'Credential biometrik perangkat tidak valid.',
    )
  }

  const credential = findCredential(auth.pegawai.id)
  if (!credential || credential.status !== 'aktif') {
    return reject(
      res,
      403,
      'BIOMETRIC_VERIFY_REQUIRED',
      'Biometrik perangkat belum terdaftar.',
    )
  }

  if (credential.credentialId !== body.credentialId) {
    return reject(
      res,
      403,
      'BIOMETRIC_VERIFY_REQUIRED',
      'Perangkat ini tidak sesuai dengan credential yang terdaftar.',
    )
  }

  res.setHeader('Cache-Control', 'no-store')
  return reply(res, {
    challenge: crypto.randomBytes(32).toString('base64url'),
    rpId: req.hostname || 'localhost',
    timeout: 120000,
    userVerification: 'required',
    allowCredentials: [
      {
        type: 'public-key',
        id: credential.credentialId,
      },
    ],
  })
})

server.post('/auth/biometric/verify', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const body = bodyObject(req)
  const requiredFields = [
    'credentialId',
    'clientDataJSON',
    'authenticatorData',
    'signature',
  ]

  if (
    requiredFields.some(
      (field) => typeof body[field] !== 'string' || !body[field],
    )
  ) {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      'Data verifikasi biometrik perangkat tidak lengkap.',
    )
  }

  res.setHeader('Cache-Control', 'no-store')
  return reply(res, { terverifikasi: true })
})

server.get('/biometric/status', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const credential = findCredential(auth.pegawai.id)
  const aktif = credential && credential.status === 'aktif'

  res.setHeader('Cache-Control', 'no-store')
  reply(res, {
    terdaftar: Boolean(aktif),
    kredensial: aktif ? deviceCredentialView(credential) : null,
  })
})

server.delete('/biometric/status', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const credential = findCredential(auth.pegawai.id)

  if (!credential || credential.status !== 'aktif') {
    return reject(
      res,
      404,
      'BIOMETRIC_NOT_FOUND',
      'Biometrik perangkat belum terdaftar.',
    )
  }

  const now = nowIsoWib()
  db.get('biometric_credentials')
    .find({ id: credential.id })
    .assign({
      status: 'dicabut',
      diperbaruiPada: now,
      dicabutPada: now,
    })
    .write()

  addAudit({
    req,
    pegawaiId: auth.pegawai.id,
    credentialId: credential.id,
    aksi: 'cabut',
    hasil: 'berhasil',
  })

  res.setHeader('Cache-Control', 'no-store')
  res.status(204).end()
})

server.get('/biometric/audit-logs', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const limitValue = req.query.limit
  const limit =
    limitValue === undefined ? 20 : Number.parseInt(String(limitValue), 10)

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    (limitValue !== undefined && String(limit) !== String(limitValue))
  ) {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      'Parameter limit harus berupa bilangan bulat 1 sampai 100.',
      [{ field: 'limit', message: 'Nilai tidak valid.' }],
    )
  }

  const sebelum = req.query.sebelum
  const sebelumDate = sebelum ? new Date(sebelum) : null

  if (sebelum && Number.isNaN(sebelumDate.getTime())) {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      'Parameter sebelum harus berupa tanggal ISO 8601 yang valid.',
      [{ field: 'sebelum', message: 'Nilai tidak valid.' }],
    )
  }

  const logs = db
    .get('biometric_audit_logs')
    .value()
    .filter((item) => item.pegawaiId === auth.pegawai.id)
    .filter((item) =>
      sebelumDate
        ? new Date(item.dibuatPada).getTime() < sebelumDate.getTime()
        : true,
    )
    .slice()
    .sort(
      (a, b) =>
        new Date(b.dibuatPada).getTime() - new Date(a.dibuatPada).getTime(),
    )
    .slice(0, limit)
    .map(auditView)

  reply(res, logs, {
    jumlah: logs.length,
    berikutnya:
      logs.length === limit ? logs[logs.length - 1].dibuatPada : null,
  })
})

const openApiSpec = buildOpenApi(PORT)

function pdfFileName() {
  const slug = openApiSpec.info.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${slug}-v${openApiSpec.info.version}.pdf`
}

async function sendOpenApiPdf(req, res) {
  try {
    const pdf = await buildOpenApiPdf(openApiSpec)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${pdfFileName()}"`,
    )
    res.setHeader('Content-Length', pdf.length)
    res.setHeader('Cache-Control', 'no-store')
    res.send(pdf)
  } catch (error) {
    console.error('Gagal membuat PDF spesifikasi API:', error)
    reject(res, 500, 'PDF_EXPORT_FAILED', 'Gagal membuat dokumen PDF.')
  }
}

server.get('/openapi.json', (req, res) => {
  res.json(openApiSpec)
})

server.get(['/docs/pdf', '/openapi.pdf'], sendOpenApiPdf)

const swaggerCustomCss = `
.swagger-ui .topbar .topbar-wrapper {
  gap: 16px;
}
.swagger-ui .export-pdf-btn {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 999px;
  background: #2563eb;
  color: #ffffff !important;
  font: 600 13px/1 sans-serif;
  text-decoration: none !important;
  box-shadow: 0 2px 10px rgba(37, 99, 235, 0.35);
  transition: background 0.15s ease, transform 0.15s ease;
  white-space: nowrap;
}
.swagger-ui .export-pdf-btn:hover {
  background: #1d4ed8;
  transform: translateY(-1px);
}
.swagger-ui .export-pdf-btn svg {
  width: 15px;
  height: 15px;
  flex: 0 0 auto;
}
@media (max-width: 640px) {
  .swagger-ui .export-pdf-btn span {
    display: none;
  }
}
`

const swaggerCustomJs = `
(function () {
  function addExportPdfButton() {
    if (document.getElementById('export-pdf-btn')) return true;
    var topbar = document.querySelector('.swagger-ui .topbar .topbar-wrapper');
    if (!topbar) return false;
    var link = document.createElement('a');
    link.id = 'export-pdf-btn';
    link.href = '/docs/pdf';
    link.className = 'export-pdf-btn';
    link.title = 'Unduh spesifikasi API dalam format PDF';
    link.setAttribute('aria-label', 'Export PDF');
    link.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg><span>Export PDF</span>';
    topbar.appendChild(link);
    return true;
  }
  var attempts = 0;
  var timer = setInterval(function () {
    if (addExportPdfButton() || ++attempts > 80) clearInterval(timer);
  }, 250);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addExportPdfButton);
  } else {
    addExportPdfButton();
  }
  if (document.body) {
    new MutationObserver(addExportPdfButton).observe(document.body, {
      childList: true,
      subtree: true,
    });
  }
})();
`

server.use(
  '/docs',
  swaggerUi.serve,
  swaggerUi.setup(openApiSpec, {
    customSiteTitle: 'e-TPP Mock API Docs',
    customCss: swaggerCustomCss,
    customJsStr: swaggerCustomJs,
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      tryItOutEnabled: true,
      docExpansion: 'list',
      defaultModelsExpandDepth: 1,
    },
  }),
)

server.get('/', (req, res) => {
  res.redirect('/docs')
})

server.get('/health', (req, res) => {
  reply(res, { status: 'ok', versi: '1.0.0', waktu: SINKRON })
})

server.get('/app/info', (req, res) => {
  reply(res, db.get('app_info').value()[0])
})

server.get('/login/info', (req, res) => {
  reply(res, { user: pegawai() })
})

server.get('/profil', (req, res) => {
  reply(res, pegawai())
})

server.get('/tpp/ringkasan', (req, res) => {
  const period = req.query.periode
    ? findPeriode(req.query.periode)
    : [...periodes()].sort((a, b) => b.periode.localeCompare(a.periode))[0]

  if (!period) {
    return reject(res, 404, 'PERIODE_NOT_FOUND', 'Periode tidak ditemukan.')
  }

  reply(res, periodToRingkasan(period))
})

server.get('/tpp/estimasi', (req, res) => {
  const now = new Date()
  const bulanBerjalan = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const period = req.query.periode
    ? findPeriode(req.query.periode)
    : findPeriode(bulanBerjalan) ||
      [...periodes()].sort((a, b) => b.periode.localeCompare(a.periode))[0]

  if (!period) {
    return reject(res, 404, 'PERIODE_NOT_FOUND', 'Periode tidak ditemukan.')
  }

  reply(res, periodToEstimasi(period, pegawaiSesi(req)))
})

server.get('/tpp/riwayat', (req, res) => {
  const tahun = Number.parseInt(req.query.tahun, 10) || 2026
  const filter = req.query.filter || 'all'
  const semua = periodes().filter((item) =>
    item.periode.startsWith(String(tahun)),
  )
  const denganStatus = semua
    .slice()
    .sort((a, b) => b.periode.localeCompare(a.periode))
    .map((item) => ({
      periode: item.periode,
      label: item.label,
      singkatan: item.singkatan,
      tppBersih: item.tppBersih,
      totalPotongan: item.totalPotongan,
      adaPotongan: item.totalPotongan > 0,
      status: item.status,
    }))

  const filtered = denganStatus.filter((item) => {
    if (filter === 'deduction') return item.adaPotongan
    if (filter === 'none') return !item.adaPotongan
    return true
  })

  const page = pagination(filtered, req.query, 12)
  const totalDiterima = semua.reduce((total, item) => total + item.tppBersih, 0)
  const rataRataBulanan = semua.length
    ? Math.round(totalDiterima / semua.length)
    : 0
  const highest = semua.reduce(
    (best, item) => (!best || item.tppBersih > best.tppBersih ? item : best),
    null,
  )
  const lowest = semua.reduce(
    (best, item) => (!best || item.tppBersih < best.tppBersih ? item : best),
    null,
  )
  const monthLabels = {
    JAN: 'Jan',
    FEB: 'Feb',
    MAR: 'Mar',
    APR: 'Apr',
    MEI: 'Mei',
    JUN: 'Jun',
    JUL: 'Jul',
    AGU: 'Agu',
    SEP: 'Sep',
    OKT: 'Okt',
    NOV: 'Nov',
    DES: 'Des',
  }

  res.json({
    data: {
      ringkasan: {
        tahun,
        totalDiterima,
        rataRataBulanan,
      },
      tren: semua
        .slice()
        .sort((a, b) => a.periode.localeCompare(b.periode))
        .map((item) => ({
          periode: item.periode,
          label: monthLabels[item.singkatan] || item.singkatan,
          tppBersih: item.tppBersih,
        })),
      tertinggi: highest
        ? {
            periode: highest.periode,
            label: highest.label.replace(' 2026', ''),
            tppBersih: highest.tppBersih,
          }
        : null,
      terendah: lowest
        ? {
            periode: lowest.periode,
            label: lowest.label.replace(' 2026', ''),
            tppBersih: lowest.tppBersih,
          }
        : null,
      periode: page.items,
    },
    meta: meta(page.meta),
  })
})

server.get('/tpp/:periode/slip', (req, res) => {
  const period = findPeriode(req.params.periode)

  if (!period || period.status === 'belum') {
    return reject(
      res,
      404,
      'SLIP_NOT_AVAILABLE',
      'Slip belum tersedia untuk periode ini.',
    )
  }
  if (period.status !== 'disalurkan') {
    return reject(
      res,
      409,
      'SLIP_NOT_FINAL',
      'Slip belum final karena status penyaluran belum selesai.',
    )
  }

  reply(res, buildSlip(period))
})

server.get('/tpp/:periode', (req, res) => {
  const period = findPeriode(req.params.periode)

  if (!period) {
    return reject(res, 404, 'PERIODE_NOT_FOUND', 'Periode tidak ditemukan.')
  }

  let kategori = kategoriRincian(period)
  if (req.query.kategori) {
    kategori = kategori.filter((item) => item.kode === req.query.kategori)
  }

  reply(res, {
    periode: period.periode,
    label: period.label,
    status: period.status,
    tanggalSalur: period.tanggalSalur,
    tppBersih: period.tppBersih,
    paguMaksimal: period.paguMaksimal,
    totalPotongan: period.totalPotongan,
    komposisi: komposisiOf(period),
    kategori,
  })
})

server.get('/notifikasi', (req, res) => {
  let items = db
    .get('notifikasi')
    .value()
    .slice()
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal))

  if (req.query.belumDibaca === 'true') {
    items = items.filter((item) => !item.dibaca)
  }

  const page = pagination(items, req.query, 20)
  const belumDibaca = db
    .get('notifikasi')
    .value()
    .filter((item) => !item.dibaca).length

  res.json({
    data: page.items.map(notifikasiView),
    meta: {
      ...page.meta,
      belumDibaca,
    },
  })
})

server.post('/notifikasi/:id/baca', (req, res) => {
  const item = db.get('notifikasi').find({ id: req.params.id }).value()

  if (!item) {
    return reject(
      res,
      404,
      'NOTIFICATION_NOT_FOUND',
      'Notifikasi tidak ditemukan.',
    )
  }

  db.get('notifikasi')
    .find({ id: req.params.id })
    .assign({ dibaca: true })
    .write()

  res.json({ data: { id: item.id, dibaca: true } })
})

server.get('/bantuan/kontak', (req, res) => {
  reply(res, db.get('bantuan_kontak').value()[0])
})

server.get('/bantuan/faq', (req, res) => {
  reply(res, {
    faq: db.get('bantuan_faq').value(),
    istilah: db.get('bantuan_istilah').value(),
  })
})

server.get('/pegawai', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  if (tugasRole(auth.pegawai) !== 'kabid') {
    return reject(
      res,
      403,
      'FORBIDDEN',
      'Hanya Kepala Bidang yang dapat mencari referensi pegawai.',
    )
  }

  const q = String(req.query.q || '').trim().toLowerCase()
  const nipQuery = q.replace(/\s+/g, '')
  const eselonFilter = String(req.query.eselon || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

  const eselonTidakValid = eselonFilter.filter(
    (item) => !['21', '22', '31', '41', '98', '99'].includes(item),
  )
  if (eselonTidakValid.length) {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      'Kode eselon tidak valid.',
      eselonTidakValid.map((item) => ({
        field: 'eselon',
        code: 'INVALID_VALUE',
        message: `Kode eselon ${item} tidak dikenal.`,
      })),
    )
  }

  const hasil = daftarPegawai()
    .filter((orang) => {
      if (
        eselonFilter.length &&
        !eselonFilter.includes(String(orang.idEselon))
      ) {
        return false
      }
      if (!q) return true

      const eselon = tugasEselonMeta(orang.idEselon)
      const haystack = [
        orang.nama,
        orang.nip,
        orang.jabatan,
        String(orang.idEselon),
        eselon.label,
        eselon.short,
      ]
        .join(' ')
        .toLowerCase()

      return (
        haystack.includes(q) ||
        String(orang.nip || '')
          .toLowerCase()
          .replace(/\s+/g, '')
          .includes(nipQuery)
      )
    })
    .map((orang) => {
      const eselon = tugasEselonMeta(orang.idEselon)
      return {
        id: orang.id,
        nama: orang.nama,
        nip: orang.nip,
        jabatan: orang.jabatan,
        eselonId: orang.idEselon,
        eselonLabel: eselon.label,
        eselonShort: eselon.short,
      }
    })

  const page = pagination(hasil, req.query, 20)

  res.json({
    data: page.items,
    meta: {
      ...meta(page.meta),
      requestId: res.locals.requestId,
    },
  })
})

server.get('/tugas-tambahan', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const statusValid = ['belum_selesai', 'terlambat', 'selesai']
  const statusFilter = req.query.status

  if (statusFilter && !statusValid.includes(statusFilter)) {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      'Filter status tidak valid.',
      [
        {
          field: 'status',
          code: 'INVALID_VALUE',
          message: `Status harus salah satu dari: ${statusValid.join(', ')}.`,
        },
      ],
    )
  }

  const role = tugasRole(auth.pegawai)
  const semua = db
    .get('tugas_tambahan')
    .value()
    .filter((task) => {
      if (role === 'kadis') return true
      if (role === 'kabid') return disposisiOf(task).diterimaKadis
      return pelaksanaOf(task).some(
        (item) => item.id === auth.pegawai.id,
      )
    })
    .map((task) => tugasRingkasView(task, auth.pegawai.id))

  const urutanStatus = { belum_selesai: 0, terlambat: 1, selesai: 2 }
  const filtered = statusFilter
    ? semua.filter((item) => item.status === statusFilter)
    : semua

  filtered.sort(
    (a, b) =>
      urutanStatus[a.status] - urutanStatus[b.status] ||
      new Date(a.tenggatWaktu).getTime() - new Date(b.tenggatWaktu).getTime(),
  )

  const page = pagination(filtered, req.query, 20)
  const belumSelesai = semua.filter((item) => item.status !== 'selesai').length
  const perluDisposisi = semua.filter(
    (item) => !item.disposisi?.diterimaKadis,
  ).length

  res.json({
    data: page.items,
    meta: {
      ...meta(page.meta),
      belumSelesai,
      perluDisposisi,
      requestId: res.locals.requestId,
    },
  })
})

server.get('/tugas-tambahan/:id', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const task = cariTugas(req.params.id)

  if (!task) {
    return reject(
      res,
      404,
      'TUGAS_NOT_FOUND',
      'Tugas tambahan tidak ditemukan.',
    )
  }

  if (!tugasDapatDiakses(task, auth.pegawai)) {
    return reject(
      res,
      403,
      'FORBIDDEN',
      'Anda tidak berhak mengakses tugas tambahan ini.',
    )
  }

  reply(res, tugasDetailView(task, auth.pegawai.id))
})

server.post('/tugas-tambahan/:id/disposisi', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  if (tugasRole(auth.pegawai) !== 'kadis') {
    return reject(
      res,
      403,
      'FORBIDDEN',
      'Hanya Kepala Dinas yang dapat meneruskan disposisi.',
    )
  }

  const task = cariTugas(req.params.id)
  if (!task) {
    return reject(
      res,
      404,
      'TUGAS_NOT_FOUND',
      'Tugas tambahan tidak ditemukan.',
    )
  }

  if (disposisiOf(task).diterimaKadis) {
    return reject(
      res,
      409,
      'DISPOSISI_SUDAH_DIKIRIM',
      'Disposisi tugas tambahan ini sudah dikirim dan terkunci.',
    )
  }

  const body = bodyObject(req)
  const penerima = Array.isArray(body.penerima) ? body.penerima : []
  const unik = [...new Set(penerima)]
  const catatan = String(body.catatan ?? '').trim()
  const detailValidasi = []

  if (!penerima.length) {
    detailValidasi.push({
      field: 'penerima',
      code: 'MIN_ONE',
      message: 'Pilih minimal 1 penerima disposisi.',
    })
  }

  if (
    penerima.some((item) => !['sekretaris', 'kabid'].includes(item)) ||
    unik.length !== penerima.length
  ) {
    detailValidasi.push({
      field: 'penerima',
      code: 'INVALID_VALUE',
      message: 'Penerima disposisi harus unik dan bernilai sekretaris atau kabid.',
    })
  }

  if (catatan.length > 500) {
    detailValidasi.push({
      field: 'catatan',
      code: 'MAX_LENGTH',
      message: 'Catatan instruksi maksimal 500 karakter.',
    })
  }

  if (detailValidasi.length) {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      detailValidasi[0].message,
      detailValidasi,
    )
  }

  task.disposisi = {
    diterimaKadis: true,
    penerima: unik,
    catatan,
  }
  task.catatanDisposisi = catatan
  simpanTugas(task)

  reply(res, tugasDetailView(task, auth.pegawai.id))
})

server.put('/tugas-tambahan/:id/pelaksana', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  if (tugasRole(auth.pegawai) !== 'kabid') {
    return reject(
      res,
      403,
      'FORBIDDEN',
      'Hanya Kepala Bidang yang dapat menetapkan tim pelaksana.',
    )
  }

  const task = cariTugas(req.params.id)
  if (!task) {
    return reject(
      res,
      404,
      'TUGAS_NOT_FOUND',
      'Tugas tambahan tidak ditemukan.',
    )
  }

  const disposisi = disposisiOf(task)
  if (!disposisi.diterimaKadis || !disposisi.penerima.includes('kabid')) {
    return reject(
      res,
      403,
      'PANEL_PENUGASAN_TERKUNCI',
      'Panel penugasan terkunci karena disposisi belum diteruskan ke Kepala Bidang.',
    )
  }

  if (tugasStatus(task) === 'selesai') {
    return reject(
      res,
      409,
      'TUGAS_SUDAH_SELESAI',
      'Tugas yang sudah selesai tidak dapat diubah tim pelaksananya.',
    )
  }

  const body = bodyObject(req)
  const ids = Array.isArray(body.pelaksanaIds) ? body.pelaksanaIds : []
  const unik = [...new Set(ids)]
  const detailValidasi = []

  if (!ids.length) {
    detailValidasi.push({
      field: 'pelaksanaIds',
      code: 'MIN_ONE',
      message: 'Pilih minimal 1 pegawai sebagai pelaksana.',
    })
  }

  if (unik.length !== ids.length) {
    detailValidasi.push({
      field: 'pelaksanaIds',
      code: 'DUPLICATE',
      message: 'Daftar pelaksana tidak boleh memuat ID ganda.',
    })
  }

  const pegawaiTerpilih = unik.map((id) => pegawaiById(String(id)))
  const idTidakDikenal = unik.filter(
    (id, index) => !pegawaiTerpilih[index],
  )

  if (idTidakDikenal.length) {
    detailValidasi.push({
      field: 'pelaksanaIds',
      code: 'UNKNOWN_PEGAWAI',
      message: `Pegawai tidak ditemukan: ${idTidakDikenal.join(', ')}.`,
    })
  }

  if (detailValidasi.length) {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      detailValidasi[0].message,
      detailValidasi,
    )
  }

  const statusLama = new Map(
    pelaksanaOf(task).map((orang) => [orang.id, orang.status]),
  )
  const daftarBaru = pegawaiTerpilih.map((orang) => ({
    id: orang.id,
    nama: orang.nama,
    nip: orang.nip,
    jabatan: orang.jabatan,
    eselonId: orang.idEselon,
    persentase: 5,
    status: statusLama.get(orang.id) || 'proses',
  }))

  task.daftarPelaksana = daftarBaru
  task.jumlahPelaksana = daftarBaru.length
  task.pelaksana = daftarBaru.map(({ status, ...orang }) => orang)
  simpanTugas(task)

  reply(res, tugasDetailView(task, auth.pegawai.id))
})

server.post('/tugas-tambahan/:id/laporan', async (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const task = cariTugas(req.params.id)
  if (!task) {
    return reject(
      res,
      404,
      'TUGAS_NOT_FOUND',
      'Tugas tambahan tidak ditemukan.',
    )
  }

  if (!pelaksanaOf(task).some((item) => item.id === auth.pegawai.id)) {
    return reject(
      res,
      403,
      'FORBIDDEN',
      'Anda tidak terdaftar sebagai pelaksana tugas tambahan ini.',
    )
  }

  if (tugasStatus(task) === 'selesai' || task.laporan) {
    return reject(
      res,
      409,
      'TUGAS_SUDAH_SELESAI',
      'Laporan untuk tugas tambahan ini sudah dikirim.',
    )
  }

  if (!pelaksanaOf(task).length) {
    return reject(
      res,
      409,
      'PELAKSANA_BELUM_DITETAPKAN',
      'Tim pelaksana belum ditetapkan.',
    )
  }

  const contentType = String(req.get('content-type') || '')
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType)

  if (!/^multipart\/form-data/i.test(contentType) || !boundaryMatch) {
    return reject(
      res,
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'Upload laporan harus menggunakan multipart/form-data.',
    )
  }

  let mentah
  try {
    mentah = await bacaBodyMentah(req, TUGAS_MAX_UPLOAD)
  } catch {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      'Body upload tidak dapat dibaca.',
    )
  }

  if (mentah.tooLarge) {
    return reject(
      res,
      413,
      'PAYLOAD_TOO_LARGE',
      'Ukuran total upload melebihi batas server.',
    )
  }

  let parsed
  try {
    parsed = parseMultipart(
      mentah.buffer,
      boundaryMatch[1] || boundaryMatch[2],
    )
  } catch {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      'Format multipart tidak valid.',
    )
  }

  const catatan = String(parsed.fields.catatan || '').trim()
  const fileEvidence = parsed.files.filter(
    (file) => file.fieldname === 'evidence' || file.fieldname === 'evidence[]',
  )
  const detailValidasi = []

  if (!catatan) {
    detailValidasi.push({
      field: 'catatan',
      code: 'REQUIRED',
      message: 'Ringkasan hasil pekerjaan wajib diisi.',
    })
  }

  if (catatan.length > 1000) {
    detailValidasi.push({
      field: 'catatan',
      code: 'MAX_LENGTH',
      message: 'Ringkasan hasil pekerjaan maksimal 1000 karakter.',
    })
  }

  if (!fileEvidence.length) {
    detailValidasi.push({
      field: 'evidence',
      code: 'REQUIRED',
      message: 'Unggah minimal 1 bukti evidence.',
    })
  }

  if (detailValidasi.length) {
    return reject(
      res,
      400,
      'VALIDATION_ERROR',
      detailValidasi[0].message,
      detailValidasi,
    )
  }

  const detailFile = []
  const evidenceBaru = []

  for (const [index, file] of fileEvidence.entries()) {
    const namaFile = namaFileAman(file.filename)
    const ekstensi = ekstensiFile(namaFile)
    const tipeFile = TUGAS_EVIDENCE_TYPES[ekstensi]

    if (!tipeFile) {
      detailFile.push({
        field: `evidence[${index}]`,
        file: namaFile,
        code: 'UNSUPPORTED_FORMAT',
        message:
          'Format tidak didukung. Gunakan PDF, DOCX, JPG, JPEG, PNG, atau WEBP.',
      })
      continue
    }

    if (file.data.length > TUGAS_EVIDENCE_MAX_SIZE) {
      detailFile.push({
        field: `evidence[${index}]`,
        file: namaFile,
        code: 'FILE_TOO_LARGE',
        message: 'Ukuran file melebihi 5 MB.',
      })
      continue
    }

    const id = newId('ev')
    evidenceBaru.push({
      id,
      namaFile,
      tipeFile,
      ukuran: file.data.length,
      url: `/tugas-tambahan/${task.id}/evidence/${id}`,
      data: file.data,
    })
  }

  if (detailFile.length) {
    return reject(
      res,
      422,
      'EVIDENCE_INVALID',
      'Satu atau lebih bukti evidence tidak valid.',
      detailFile,
    )
  }

  for (const item of evidenceBaru) {
    tugasEvidenceFiles.set(item.id, item.data)
  }

  const daftarSelesai = pelaksanaOf(task).map((orang) => ({
    ...orang,
    status: 'selesai',
  }))

  task.status = 'selesai'
  task.daftarPelaksana = daftarSelesai
  task.jumlahPelaksana = daftarSelesai.length
  task.pelaksana = daftarSelesai.map(({ status, ...orang }) => orang)
  task.laporan = {
    catatan,
    waktuSelesai: nowIsoWib(),
    evidence: evidenceBaru.map(({ data, ...item }) => item),
    statusVerifikasi: 'menunggu',
  }
  simpanTugas(task)

  res.status(201)
  reply(res, tugasDetailView(task, auth.pegawai.id))
})

server.delete('/tugas-tambahan/:id/laporan', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const task = cariTugas(req.params.id)
  if (!task) {
    return reject(
      res,
      404,
      'TUGAS_NOT_FOUND',
      'Tugas tambahan tidak ditemukan.',
    )
  }

  if (!pelaksanaOf(task).some((item) => item.id === auth.pegawai.id)) {
    return reject(
      res,
      403,
      'FORBIDDEN',
      'Anda tidak terdaftar sebagai pelaksana tugas tambahan ini.',
    )
  }

  if (!task.laporan) {
    return reject(
      res,
      409,
      'LAPORAN_TIDAK_ADA',
      'Tidak ada laporan aktif untuk dibatalkan.',
    )
  }

  const laporan = laporanView(task)
  if (laporan?.evidence) {
    laporan.evidence.forEach((item) => tugasEvidenceFiles.delete(item.id))
  }

  const daftarProses = pelaksanaOf(task).map((orang) => ({
    ...orang,
    status: 'proses',
  }))

  task.status = 'belum_selesai'
  task.daftarPelaksana = daftarProses
  task.jumlahPelaksana = daftarProses.length
  task.pelaksana = daftarProses.map(({ status, ...orang }) => orang)
  task.laporan = null
  simpanTugas(task)

  reply(res, tugasDetailView(task, auth.pegawai.id))
})

server.get('/tugas-tambahan/:id/evidence/:evidenceId', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const task = cariTugas(req.params.id)
  if (!task) {
    return reject(
      res,
      404,
      'TUGAS_NOT_FOUND',
      'Tugas tambahan tidak ditemukan.',
    )
  }

  if (!tugasDapatDiakses(task, auth.pegawai)) {
    return reject(
      res,
      403,
      'FORBIDDEN',
      'Anda tidak berhak mengakses evidence tugas ini.',
    )
  }

  const laporan = laporanView(task)
  const evidence = laporan?.evidence.find(
    (item) => item.id === req.params.evidenceId,
  )

  if (!evidence) {
    return reject(
      res,
      404,
      'EVIDENCE_NOT_FOUND',
      'Bukti evidence tidak ditemukan.',
    )
  }

  const data =
    tugasEvidenceFiles.get(evidence.id) ||
    Buffer.from(`Mock evidence: ${evidence.namaFile}\n`)
  const namaFile = namaFileAman(evidence.namaFile)

  res.setHeader('Content-Type', evidence.tipeFile)
  res.setHeader('Content-Disposition', `inline; filename="${namaFile}"`)
  res.setHeader('Content-Length', data.length)
  res.setHeader('Cache-Control', 'private, no-store')
  res.send(data)
})

server.get('/tugas-tambahan/:id/lampiran', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const task = cariTugas(req.params.id)
  if (!task) {
    return reject(
      res,
      404,
      'TUGAS_NOT_FOUND',
      'Tugas tambahan tidak ditemukan.',
    )
  }

  if (!tugasDapatDiakses(task, auth.pegawai)) {
    return reject(
      res,
      403,
      'FORBIDDEN',
      'Anda tidak berhak mengakses lampiran tugas ini.',
    )
  }

  if (!task.lampiran) {
    return reject(
      res,
      404,
      'LAMPIRAN_NOT_FOUND',
      'Tugas tambahan tidak memiliki lampiran.',
    )
  }

  const namaFile = namaFileAman(task.lampiran.nama)
  const ekstensi = ekstensiFile(namaFile)
  const data = Buffer.from(
    `Lampiran pendukung: ${task.lampiran.nama}\n\nBerkas contoh mock server.\n`,
  )

  res.setHeader(
    'Content-Type',
    TUGAS_EVIDENCE_TYPES[ekstensi] || 'application/octet-stream',
  )
  res.setHeader('Content-Disposition', `attachment; filename="${namaFile}"`)
  res.setHeader('Content-Length', data.length)
  res.setHeader('Cache-Control', 'private, no-store')
  res.send(data)
})

server.use(router)

server.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err)
  }

  if (err?.type === 'entity.parse.failed') {
    return reject(res, 400, 'VALIDATION_ERROR', 'Body JSON tidak valid.')
  }

  if (err?.type === 'entity.too.large') {
    return reject(
      res,
      413,
      'PAYLOAD_TOO_LARGE',
      'Ukuran permintaan melebihi batas upload server.',
    )
  }

  return reject(
    res,
    500,
    'INTERNAL_ERROR',
    'Terjadi kesalahan pada server.',
  )
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`e-TPP mock API berjalan di http://localhost:${PORT}`)
  console.log(`Swagger UI: http://localhost:${PORT}/docs`)
  console.log(`OpenAPI JSON: http://localhost:${PORT}/openapi.json`)
  console.log('Endpoint autentikasi tidak disediakan (json-server auth dikecualikan).')
})
