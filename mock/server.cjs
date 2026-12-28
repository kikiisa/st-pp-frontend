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

function periodToEstimasi(period) {
  const komponen = komponenOf(period)
  const pagu = Number.isFinite(period.paguMaksimal) ? period.paguMaksimal : null
  const potongan = Number.isFinite(period.totalPotongan)
    ? period.totalPotongan
    : null
  const bersih = Number.isFinite(period.tppBersih) ? period.tppBersih : null

  return {
    id: period.id || `tpp_${String(period.periode).replace('-', '_')}`,
    periode: period.periode,
    label: period.label,
    singkatan: period.singkatan,
    status: 'estimasi',
    tanggalSalur: null,
    paguMaksimal: pagu,
    totalPotongan: potongan,
    tppBersih: bersih,
    estimasi: true,
    final: false,
    rincian: {
      tppIndikator: bersih,
      indikator: [],
      capKinerja: null,
      capAbsen: null,
      absensi: null,
      potTugas: 0,
      tugasTerlambat: [],
      potTgr: 0,
      potDinamis: potongan,
      potDinamisDetail: komponen.map((item) => ({
        nama: item.label,
        label: item.ringkasan || null,
        amt: item.nominal,
      })),
      komponenPotongan: komponen.map((item) => ({
        kode: item.kode,
        label: item.label,
        detail: item.ringkasan || null,
        nominal: item.nominal,
      })),
    },
    alasanDataKurang: [],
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

function tugasRingkasView(task, pegawaiId) {
  const status = tugasStatus(task)
  const peran = task.pelaksana.find((item) => item.id === pegawaiId)

  return {
    id: task.id,
    kode: task.kode,
    judul: task.judul,
    ringkasan: task.deskripsi,
    opd: task.opd,
    bidang: task.bidang,
    prioritas: task.prioritas,
    tanggalMulai: task.tanggalMulai,
    tenggatWaktu: task.tenggatWaktu,
    status,
    peranSaya: peran?.jabatan || null,
    jumlahPelaksana: task.pelaksana.length,
    daftarPelaksana: task.pelaksana.map((item) => ({
      id: item.id,
      nama: item.nama,
    })),
    laporan: task.laporan
      ? {
          ringkasanHasil: task.laporan.ringkasanHasil,
          tanggalSelesai: task.laporan.tanggalSelesai,
        }
      : null,
  }
}

function tugasDetailView(task, pegawaiId) {
  const status = tugasStatus(task)
  const ringkasan = tugasRingkasView(task, pegawaiId)

  return {
    ...ringkasan,
    deskripsi: task.deskripsi,
    catatanDisposisi: task.catatanDisposisi || null,
    lampiran: task.lampiran || null,
    kaban: task.kaban,
    sekretaris: task.sekretaris,
    kabid: task.kabid,
    pelaksana: task.pelaksana.map((item) => ({
      ...item,
      saya: item.id === pegawaiId,
    })),
    laporan: task.laporan || null,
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
        nama: task.pelaksana.map((item) => item.nama).join(', '),
        nip: null,
        daftar: task.pelaksana.map((item) => ({
          id: item.id,
          nama: item.nama,
          nip: item.nip,
          saya: item.id === pegawaiId,
        })),
        persentase: task.pelaksana[0]?.persentase ?? 5,
      },
    ],
  }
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

function pdfText(value) {
  return String(value)
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function buildPdf(lines) {
  const content = lines
    .map(
      (line, index) =>
        `BT /F1 ${index === 0 ? 15 : 10} Tf 40 ${795 - index * 15} Td (${pdfText(line)}) Tj ET`,
    )
    .join('\n')

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]

  let pdf = '%PDF-1.4\n'
  const offsets = [0]

  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf))
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  })

  const xrefOffset = Buffer.byteLength(pdf)
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`

  return Buffer.from(pdf, 'latin1')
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
  const orang = pegawai()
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

  reply(res, periodToEstimasi(period))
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

server.get('/tpp/:periode/slip/pdf', (req, res) => {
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

  const slip = buildSlip(period)
  const lines = [
    'SLIP RINCIAN TPP',
    `${slip.instansi.pemerintah} - ${slip.instansi.unit}`,
    `Periode: ${slip.label}`,
    '',
    `Nama: ${slip.pegawai.nama}`,
    `NIP: ${slip.pegawai.nip}`,
    `Jabatan: ${slip.pegawai.jabatan}`,
    `Unit kerja: ${slip.pegawai.unitKerja}`,
    '',
    `Pagu Maksimal: Rp ${slip.paguMaksimal.toLocaleString('id-ID')}`,
  ]

  slip.kategori.forEach((kategori) => {
    lines.push('', kategori.label)
    kategori.komponen.forEach((item) => {
      lines.push(
        `  ${item.label} - Rp ${item.nominal.toLocaleString('id-ID')}`,
      )
    })
    lines.push(`  Subtotal - Rp ${kategori.subtotal.toLocaleString('id-ID')}`)
  })

  lines.push(
    '',
    `TPP Bersih: Rp ${slip.tppBersih.toLocaleString('id-ID')}`,
    `Ditransfer: ${slip.tanggalTransfer}`,
    `Kode verifikasi: ${slip.kodeVerifikasi}`,
    '',
    slip.catatan,
  )

  const pdf = buildPdf(lines)
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="slip-tpp-${period.periode}.pdf"`,
  )
  res.setHeader('Content-Length', pdf.length)
  res.send(pdf)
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

server.get('/tugas-tambahan', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const semua = db
    .get('tugas_tambahan')
    .value()
    .filter((task) =>
      (task.pelaksana || []).some((item) => item.id === auth.pegawai.id),
    )
    .map((task) => tugasRingkasView(task, auth.pegawai.id))

  const urutanStatus = { belum_selesai: 0, terlambat: 1, selesai: 2 }
  const filtered = req.query.status
    ? semua.filter((item) => item.status === req.query.status)
    : semua

  filtered.sort(
    (a, b) =>
      urutanStatus[a.status] - urutanStatus[b.status] ||
      new Date(a.tenggatWaktu).getTime() - new Date(b.tenggatWaktu).getTime(),
  )

  const page = pagination(filtered, req.query, 20)
  const belumSelesai = semua.filter((item) => item.status !== 'selesai').length

  res.json({
    data: page.items,
    meta: {
      ...page.meta,
      total: semua.length,
      belumSelesai,
    },
  })
})

server.get('/tugas-tambahan/:id', (req, res) => {
  const auth = authenticate(req, res)
  if (!auth) return

  const task = db.get('tugas_tambahan').find({ id: req.params.id }).value()

  if (!task) {
    return reject(
      res,
      404,
      'TUGAS_NOT_FOUND',
      'Tugas tambahan tidak ditemukan.',
    )
  }

  if (!(task.pelaksana || []).some((item) => item.id === auth.pegawai.id)) {
    return reject(
      res,
      403,
      'FORBIDDEN',
      'Anda tidak terdaftar sebagai pelaksana tugas tambahan ini.',
    )
  }

  reply(res, tugasDetailView(task, auth.pegawai.id))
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
      'Ukuran permintaan melebihi batas. Maksimal gambar 5 MB.',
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
