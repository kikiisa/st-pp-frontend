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
  'levelEselon',
  'level_eselon',
]

const ESELON_ALIASES = [
  [/^ii\.?\s*a$/i, 21],
  [/^ii\.?\s*b$/i, 22],
  [/^iii\.?\s*a$/i, 31],
  [/^iii\.?\s*b$/i, 32],
  [/^iii$/i, 31],
  [/^iv\.?\s*a$/i, 41],
  [/^iv\.?\s*b$/i, 42],
  [/^iv$/i, 41],
  [/^jf(?:\s*98)?$/i, 98],
  [/^(?:99|pelaksana|fungsional)$/i, 99],
]

export function normalizeEselonId(value) {
  if (value === null || value === undefined) return null

  if (typeof value === 'object') {
    return normalizeEselonId(
      value.id ??
        value.idEselon ??
        value.id_eselon ??
        value.eselonId ??
        value.eselon_id ??
        value.kode ??
        value.value,
    )
  }

  const raw = String(value).trim()
  if (!raw) return null

  if (/^\d+$/.test(raw)) return Number(raw)

  const option = ESELON_LIST.find(
    (item) => item.label.toLowerCase() === raw.toLowerCase(),
  )
  if (option) return option.id

  const alias = ESELON_ALIASES.find(([pattern]) => pattern.test(raw))
  return alias ? alias[1] : null
}

export function getEselonOption(value) {
  const id = normalizeEselonId(value)
  if (!id) return null
  return ESELON_BY_ID.get(String(id)) || null
}

export function extractEselonValue(source) {
  if (!source) return null

  const candidates = [
    source,
    source.user,
    source.pegawai,
    source.profil,
    source.data,
    source.atribut,
  ]

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object') continue

    for (const key of ESELON_KEYS) {
      const value = candidate[key]
      if (value !== undefined && value !== null && value !== '') {
        return value
      }
    }
  }

  return null
}

export function getEselonLabel(value) {
  const option = getEselonOption(value)
  if (option) return option.label

  const id = normalizeEselonId(value)
  return id ? `Eselon ${id}` : 'Eselon tidak diketahui'
}
