export const ESELON_LIST = [
  {
    id: 21,
    short: 'II.a',
    label: 'Eselon II.a (Sekda)',
    role: 'kadis',
  },
  {
    id: 22,
    short: 'II.b',
    label: 'Eselon II.b (Asisten / Kepala OPD)',
    role: 'kadis',
  },
  {
    id: 31,
    short: 'III.a',
    label: 'Eselon III.a (Sekretaris / Kabag)',
    role: 'kabid',
  },
  {
    id: 32,
    short: 'III.b',
    label: 'Eselon III.b (Kepala Bidang)',
    role: 'kabid',
  },
  {
    id: 41,
    short: 'IV',
    label: 'Eselon IV.a / IV.b (Kasubag / Kasi)',
    role: 'pelaksana',
  },
  {
    id: 42,
    short: 'IV.b',
    label: 'Eselon IV.b (Kasubag / Kasi)',
    role: 'pelaksana',
  },
  {
    id: 98,
    short: 'JF 98',
    label: 'JF Penyetaraan / Khusus (98)',
    role: 'pelaksana',
  },
  {
    id: 99,
    short: 'Pelaksana 99',
    label: 'Fungsional & Pelaksana (99)',
    role: 'pelaksana',
  },
]

export const ROLE_META = {
  kadis: {
    eyebrow: 'Pimpinan · Eselon II',
    title: 'Disposisi Tugas',
    subtitle:
      'Periksa daftar pejabat penerima disposisi lalu centang siapa yang akan melaksanakan tugas tambahan.',
  },
  kabid: {
    eyebrow: 'Kepala Bidang · Eselon III',
    title: 'Penugasan Tim',
    subtitle:
      'Cari pegawai berdasarkan nama, NIP, jabatan, atau eselon lalu tetapkan tim pelaksana tugas tambahan.',
  },
  pelaksana: {
    eyebrow: 'Pelaksana · Eselon IV / JF',
    title: 'Laporan & Evidence',
    subtitle:
      'Kerjakan tugas tambahan, isi ringkasan hasil, dan unggah bukti evidence sebelum menandai tugas selesai.',
  },
}

const ESELON_BY_ID = new Map(
  ESELON_LIST.map((item) => [String(item.id), item]),
)

const ESELON_KEYS = [
  'idEselon',
  'id_eselon',
  'eselonId',
  'eselon_id',
  'kodeEselon',
  'kode_eselon',
  'idEselonPegawai',
  'id_eselon_pegawai',
  'kodeEselonId',
  'eselon',
  'eselonLabel',
  'eselon_label',
  'namaEselon',
  'nama_eselon',
  'eselonShort',
  'eselon_short',
  'levelEselon',
  'level_eselon',
]

// API staging mengembalikan label seperti "Eselon III.a (31)" dan
// eselonShort "III.a 31", jadi pola harus menerima awalan "Eselon",
// kode numerik di dalam kurung, dan kode numerik di akhir string.
const ESELON_ALIASES = [
  [/\bii\.?\s*a\b/i, 21],
  [/\bii\.?\s*b\b/i, 22],
  [/\biii\.?\s*a\b/i, 31],
  [/\biii\.?\s*b\b/i, 32],
  [/\biv\.?\s*a\b/i, 41],
  [/\biv\.?\s*b\b/i, 42],
  [/\bjf(?:\s*98)?\b/i, 98],
  [/^(?:99|pelaksana|fungsional)$/i, 99],
]

const ROLE_TO_ESELON = {
  kadis: 22,
  kaban: 22,
  'kepala dinas': 22,
  'kepala badan': 22,
  sekretaris: 31,
  kabid: 32,
  'kepala bidang': 32,
  pelaksana: 99,
}

export function normalizeEselonId(value) {
  if (value === null || value === undefined) return null

  if (typeof value === 'object') {
    for (const key of [
      'id',
      'idEselon',
      'id_eselon',
      'eselonId',
      'eselon_id',
      'kode',
      'value',
      'label',
      'eselonLabel',
      'eselonShort',
      'nama',
    ]) {
      const id = normalizeEselonId(value[key])
      if (id) return id
    }
    return null
  }

  const raw = String(value).trim()
  if (!raw) return null

  if (/^\d+$/.test(raw)) return Number(raw)

  const option = ESELON_LIST.find(
    (item) => item.label.toLowerCase() === raw.toLowerCase(),
  )
  if (option) return option.id

  // Kode eksplisit di dalam kurung, mis. "Eselon III.a (31)".
  const parenthesized = raw.match(/\((\d{2})\)/)
  if (parenthesized && ESELON_BY_ID.has(parenthesized[1])) {
    return Number(parenthesized[1])
  }

  const alias = ESELON_ALIASES.find(([pattern]) => pattern.test(raw))
  if (alias) return alias[1]

  // Kode di akhir string, mis. eselonShort "III.a 31" / "JF 98".
  const trailing = raw.match(/\b(21|22|31|32|41|42|98|99)\s*$/)
  if (trailing) return Number(trailing[1])

  return ROLE_TO_ESELON[raw.toLowerCase()] ?? null
}

export function getEselonOption(value) {
  const id = normalizeEselonId(value)
  if (!id) return null
  return ESELON_BY_ID.get(String(id)) || null
}

function eselonFromJabatan(jabatan) {
  const text = String(jabatan || '').toLowerCase()
  if (!text) return null
  if (/\bsekretaris daerah\b/.test(text)) return 21
  if (/\bkepala bidang\b/.test(text)) return 32
  if (/\b(kepala dinas|kepala badan|kadis|kaban)\b/.test(text)) return 22
  if (/\bsekretaris (dinas|badan)\b/.test(text)) return 31
  return null
}

// Cari eselon secara rekursif (profil bisa bersarang di user/pegawai/
// data/jabatan/eselon) dan kembalikan nilai pertama yang benar-benar
// terbaca. Nilai yang tidak terbaca tidak boleh menutupi field lain.
export function extractEselonValue(source, depth = 0) {
  if (!source || depth > 4) return null
  if (typeof source !== 'object') {
    return getEselonOption(source) ? source : null
  }

  for (const key of ESELON_KEYS) {
    const value = source[key]
    if (value !== undefined && value !== null && value !== '') {
      if (getEselonOption(value)) return value
      const nested = extractEselonValue(value, depth + 1)
      if (nested !== null) return nested
    }
  }

  for (const key of ['peranSaya', 'peran', 'role', 'jenisPenerima']) {
    const value = source[key]
    if (value && getEselonOption(value)) return value
  }

  const fromJabatan = eselonFromJabatan(
    typeof source.jabatan === 'string'
      ? source.jabatan
      : source.jabatan?.nama,
  )
  if (fromJabatan) return fromJabatan

  for (const key of [
    'user',
    'pegawai',
    'profil',
    'data',
    'atribut',
    'jabatan',
    'unitKerja',
  ]) {
    const nested = extractEselonValue(source[key], depth + 1)
    if (nested !== null) return nested
  }

  return null
}

export function getEselonLabel(value) {
  const option = getEselonOption(value)
  if (option) return option.label

  const id = normalizeEselonId(value)
  return id ? `Eselon ${id}` : 'Eselon tidak diketahui'
}
