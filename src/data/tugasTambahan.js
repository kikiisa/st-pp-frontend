export const EVIDENCE_MAX_SIZE = 5 * 1024 * 1024
export const EVIDENCE_EXTENSIONS = ['pdf', 'docx', 'jpg', 'jpeg', 'png', 'webp']
export const EVIDENCE_ACCEPT = '.pdf,.docx,.jpg,.jpeg,.png,.webp'

const MIME_BY_EXTENSION = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

export function getFileExtension(fileName = '') {
  const clean = String(fileName).split('?')[0]
  const dot = clean.lastIndexOf('.')
  if (dot < 0) return ''
  return clean.slice(dot + 1).toLowerCase()
}

export function guessMimeType(fileName = '') {
  return MIME_BY_EXTENSION[getFileExtension(fileName)] || 'application/octet-stream'
}

export function classifyEvidence(fileName = '', mimeType = '') {
  const ext = getFileExtension(fileName)
  const type = String(mimeType || '').toLowerCase()

  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext) || type.startsWith('image/')) {
    return 'image'
  }
  if (ext === 'pdf' || type === 'application/pdf') return 'pdf'
  if (ext === 'docx' || type.includes('wordprocessingml')) return 'docx'
  return 'other'
}

export function formatFileSize(bytes) {
  const value = Number(bytes) || 0
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) {
    return `${new Intl.NumberFormat('id-ID', {
      maximumFractionDigits: 1,
    }).format(value / 1024)} KB`
  }
  return `${new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 1,
  }).format(value / (1024 * 1024))} MB`
}

export function validateEvidenceFile(file) {
  if (!file) {
    return { ok: false, reason: 'File tidak valid.' }
  }

  const extension = getFileExtension(file.name)
  if (!EVIDENCE_EXTENSIONS.includes(extension)) {
    return {
      ok: false,
      reason:
        'Format tidak didukung. Gunakan PDF, DOCX, JPG, JPEG, PNG, atau WEBP.',
    }
  }

  if (file.size > EVIDENCE_MAX_SIZE) {
    return {
      ok: false,
      reason: `Ukuran file melebihi 5 MB (${formatFileSize(file.size)}).`,
    }
  }

  return { ok: true }
}

export function normalizeEvidence(file) {
  return {
    namaFile: file.name,
    tipeFile: file.type || guessMimeType(file.name),
    ukuran: file.size,
  }
}

export const PEGAWAI_REFERENSI = [
  {
    id: 'pgw_102',
    nama: 'Ir. Bambang Prasetyo, M.Si.',
    nip: '19660412 199203 1 002',
    jabatan: 'Sekretaris Daerah',
    eselonId: 21,
  },
  {
    id: 'pgw_101',
    nama: 'Drs. Hasanudin Mappalewa, M.Si.',
    nip: '19680512 199003 1 004',
    jabatan: 'Kepala Dinas Pendidikan',
    eselonId: 22,
  },
  {
    id: 'pgw_103',
    nama: 'Dra. Sri Wahyuni, M.Pd.',
    nip: '19720308 199803 2 003',
    jabatan: 'Sekretaris Dinas Pendidikan',
    eselonId: 31,
  },
  {
    id: 'pgw_104',
    nama: 'Drs. Abdul Rahman, M.Pd.',
    nip: '19750921 200003 1 002',
    jabatan: 'Kepala Bidang Pembinaan Ketenagaan',
    eselonId: 31,
  },
  {
    id: 'pgw_105',
    nama: 'Dra. Nurhayati, M.Pd.',
    nip: '19780102 200403 2 001',
    jabatan: 'Kepala Bidang Dinas Pendidikan',
    eselonId: 31,
  },
  {
    id: 'pgw_106',
    nama: 'Hj. Fatmah Ismail, S.Pd.',
    nip: '19790517 200501 2 004',
    jabatan: 'Kepala Sub Bagian Umum',
    eselonId: 41,
  },
  {
    id: 'pgw_107',
    nama: 'Ahmad Fauzi, S.Kom.',
    nip: '19830621 200901 1 003',
    jabatan: 'Kepala Seksi Data dan Informasi',
    eselonId: 41,
  },
  {
    id: 'pgw_001',
    nama: 'Rani Anggraini, S.Kom.',
    nip: '19920315 201001 2 002',
    jabatan: 'Analis Kepegawaian Ahli Muda',
    eselonId: 98,
  },
  {
    id: 'pgw_002',
    nama: 'Budi Santoso, S.E.',
    nip: '19870410 201101 1 003',
    jabatan: 'Analis Kinerja',
    eselonId: 98,
  },
  {
    id: 'pgw_003',
    nama: 'Siti Nurhaliza, S.Pd.',
    nip: '19900522 201503 2 001',
    jabatan: 'Pengelola Kepegawaian',
    eselonId: 99,
  },
  {
    id: 'pgw_004',
    nama: 'Andi Pratama, S.Kom.',
    nip: '19911102 201801 1 005',
    jabatan: 'Pengelola Sistem Informasi',
    eselonId: 99,
  },
  {
    id: 'pgw_005',
    nama: 'Dewi Lestari, S.E.',
    nip: '19920918 201601 2 004',
    jabatan: 'Bendahara Pengeluaran Pembantu',
    eselonId: 99,
  },
]

export const MOCK_TUGAS_TAMBAHAN = [
  {
    id: 'tt_001',
    kode: 'TT-2026-001',
    judul: 'Penyusunan Laporan Evaluasi Kinerja Triwulan IV',
    ringkasan:
      'Menyusun laporan evaluasi capaian kinerja pegawai triwulan IV berdasarkan data SKP, presensi, dan realisasi program pada Bidang Pembinaan Ketenagaan.',
    opd: 'Dinas Pendidikan',
    bidang: 'Bidang Pembinaan Ketenagaan',
    prioritas: 'tinggi',
    tanggalMulai: '2026-12-22',
    tenggatWaktu: '2027-01-05T16:00:00+08:00',
    status: 'belum_selesai',
    disposisi: {
      diterimaKadis: false,
      penerima: [],
      catatan: '',
    },
    jumlahPelaksana: 0,
    daftarPelaksana: [],
    laporan: null,
  },
  {
    id: 'tt_002',
    kode: 'TT-2026-002',
    judul: 'Pemutakhiran Data Kepegawaian Semester II',
    ringkasan:
      'Memutakhirkan data kepegawaian seluruh ASN di lingkungan Dinas Pendidikan pada semester II, meliputi data golongan, jabatan, unit kerja, dan status kepegawaian.',
    opd: 'Dinas Pendidikan',
    bidang: 'Bidang Pembinaan Ketenagaan',
    prioritas: 'sedang',
    tanggalMulai: '2026-12-10',
    tenggatWaktu: '2027-01-08T16:00:00+08:00',
    status: 'belum_selesai',
    disposisi: {
      diterimaKadis: true,
      penerima: ['sekretaris', 'kabid'],
      catatan:
        'Pastikan data yang diperbarui sudah diverifikasi dengan berkas fisik kepegawaian sebelum laporan diserahkan.',
    },
    jumlahPelaksana: 0,
    daftarPelaksana: [],
    laporan: null,
  },
  {
    id: 'tt_003',
    kode: 'TT-2026-003',
    judul: 'Rekonsiliasi Data TPP dengan SIMGAJI',
    ringkasan:
      'Melakukan rekonsiliasi data potongan TPP pegawai dengan data pada aplikasi SIMGAJI periode November 2026 dan menyusun daftar selisih untuk ditindaklanjuti bendahara pengeluaran.',
    opd: 'Dinas Pendidikan',
    bidang: 'Bidang Pembinaan Ketenagaan',
    prioritas: 'tinggi',
    tanggalMulai: '2026-12-15',
    tenggatWaktu: '2027-01-03T16:00:00+08:00',
    status: 'belum_selesai',
    disposisi: {
      diterimaKadis: true,
      penerima: ['kabid'],
      catatan:
        'Segera selesaikan rekonsiliasi. Koordinasikan dengan bendahara pengeluaran pembantu.',
    },
    jumlahPelaksana: 2,
    daftarPelaksana: [
      {
        id: 'pgw_001',
        nama: 'Rani Anggraini, S.Kom.',
        nip: '19920315 201001 2 002',
        jabatan: 'Analis Kepegawaian Ahli Muda',
        eselonId: 98,
        status: 'selesai',
      },
      {
        id: 'pgw_005',
        nama: 'Dewi Lestari, S.E.',
        nip: '19920918 201601 2 004',
        jabatan: 'Bendahara Pengeluaran Pembantu',
        eselonId: 99,
        status: 'proses',
      },
    ],
    laporan: null,
  },
  {
    id: 'tt_004',
    kode: 'TT-2026-004',
    judul: 'Inventarisasi Aset Ruang Kelas',
    ringkasan:
      'Inventarisasi dan pemutakhiran daftar aset ruang kelas pada satuan pendidikan di lingkungan Dinas Pendidikan sesuai format kartu inventaris barang.',
    opd: 'Dinas Pendidikan',
    bidang: 'Bidang Pembinaan Ketenagaan',
    prioritas: 'rendah',
    tanggalMulai: '2026-12-01',
    tenggatWaktu: '2026-12-12T16:00:00+08:00',
    status: 'selesai',
    disposisi: {
      diterimaKadis: true,
      penerima: ['sekretaris', 'kabid'],
      catatan:
        'Lengkapi dokumentasi foto dan berita acara sebelum laporan akhir dikirim.',
    },
    jumlahPelaksana: 2,
    daftarPelaksana: [
      {
        id: 'pgw_002',
        nama: 'Budi Santoso, S.E.',
        nip: '19870410 201101 1 003',
        jabatan: 'Analis Kinerja',
        eselonId: 98,
        status: 'selesai',
      },
      {
        id: 'pgw_004',
        nama: 'Andi Pratama, S.Kom.',
        nip: '19911102 201801 1 005',
        jabatan: 'Pengelola Sistem Informasi',
        eselonId: 99,
        status: 'selesai',
      },
    ],
    laporan: {
      catatan:
        'Inventarisasi selesai untuk 36 ruang kelas. Seluruh data telah diverifikasi dan dilengkapi dokumentasi foto serta berita acara.',
      waktuSelesai: '2026-12-11T14:20:00+08:00',
      evidence: [
        {
          namaFile: 'Laporan Final Inventarisasi Aset.pdf',
          tipeFile: 'application/pdf',
          ukuran: 3420000,
        },
        {
          namaFile: 'Dokumentasi Ruang Kelas.jpg',
          tipeFile: 'image/jpeg',
          ukuran: 860000,
        },
      ],
    },
  },
  {
    id: 'tt_005',
    kode: 'TT-2026-005',
    judul: 'Penyusunan Renstra Dinas Pendidikan',
    ringkasan:
      'Menyusun rancangan awal Rencana Strategis Dinas Pendidikan periode lima tahun berikutnya bersama seluruh kepala bidang.',
    opd: 'Dinas Pendidikan',
    bidang: 'Bidang Pembinaan Ketenagaan',
    prioritas: 'sedang',
    tanggalMulai: '2026-12-20',
    tenggatWaktu: '2027-01-12T16:00:00+08:00',
    status: 'belum_selesai',
    disposisi: {
      diterimaKadis: true,
      penerima: ['sekretaris'],
      catatan: 'Dikoordinasikan terlebih dahulu dengan Sekretaris Dinas.',
    },
    jumlahPelaksana: 0,
    daftarPelaksana: [],
    laporan: null,
  },
]
