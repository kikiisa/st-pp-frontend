const baseSpec = JSON.parse(
  JSON.stringify(require('../api.json')),
)

function jsonContent(schema, example) {
  return {
    'application/json': {
      schema,
      ...(example !== undefined ? { example } : {}),
    },
  }
}

function ok(description, schema, example) {
  return { description, content: jsonContent(schema, example) }
}

function error(description, example) {
  return {
    description,
    content: jsonContent(
      { $ref: '#/components/schemas/ErrorResponse' },
      example
        ? { error: { ...example, details: example.details ?? null } }
        : undefined,
    ),
  }
}

function metaSchema(extra = {}) {
  return {
    type: 'object',
    properties: {
      sinkron: {
        type: 'string',
        format: 'date-time',
        example: '2026-12-12T08:12:00+08:00',
      },
      sumber: {
        type: 'array',
        items: { type: 'string' },
        example: ['SIMGAJI', 'SIMPEG'],
      },
      requestId: { type: 'string', example: 'req_mxqvyxdg' },
      ...extra,
    },
  }
}

function normalizeExistingErrors(spec) {
  spec.components.schemas.ErrorResponse = {
    type: 'object',
    required: ['error'],
    properties: {
      error: {
        type: 'object',
        required: ['code', 'message'],
        properties: {
          code: {
            type: 'string',
            description: 'Kode kesalahan mesin.',
            example: 'BIOMETRIC_NOT_FOUND',
          },
          message: {
            type: 'string',
            description: 'Pesan kesalahan yang dapat ditampilkan ke pengguna.',
            example: 'Biometrik perangkat belum terdaftar.',
          },
          details: {
            nullable: true,
            description: 'Detail tambahan kesalahan, misalnya daftar field tidak valid.',
            example: null,
          },
        },
      },
    },
  }

  for (const operations of Object.values(spec.paths)) {
    for (const operation of Object.values(operations)) {
      if (!operation.responses) continue

      for (const response of Object.values(operation.responses)) {
        const example =
          response?.content?.['application/json']?.example

        if (
          example &&
          typeof example === 'object' &&
          typeof example.code === 'string' &&
          typeof example.message === 'string' &&
          !('error' in example)
        ) {
          response.content['application/json'].example = {
            error: {
              code: example.code,
              message: example.message,
              details: null,
            },
          }
        }
      }
    }
  }
}

function buildOpenApi(port) {
  const spec = JSON.parse(JSON.stringify(baseSpec))

  normalizeExistingErrors(spec)

  spec.info = {
    ...spec.info,
    title: 'e-TPP API (Mock Server)',
    version: '1.0.0',
    description: [
      'Dokumentasi interaktif mock API e-TPP Kabupaten Gorontalo.',
      '',
      'Mencakup endpoint biometrik perangkat WebAuthn serta endpoint data TPP, notifikasi, bantuan, dan alur tugas tambahan (disposisi, penugasan tim, laporan, dan evidence) yang disimulasikan dari `mock/db.json`.',
      '',
      '**Privasi:** mock hanya menyimpan credential ID WebAuthn, kunci publik, metadata perangkat, dan audit log. Data biometrik mentah tidak pernah diterima.',
    ].join('\n'),
  }

  spec.servers = [
    {
      url: `http://localhost:${port}`,
      description: 'Mock server lokal',
    },
    ...(baseSpec.servers || []),
  ]

  spec.tags = [
    ...(baseSpec.tags || []),
    { name: 'Sistem', description: 'Kesehatan dan informasi layanan.' },
    { name: 'Aplikasi', description: 'Informasi aplikasi dan profil pengguna.' },
    { name: 'TPP', description: 'Data ringkasan, riwayat, rincian, dan slip TPP.' },
    { name: 'Notifikasi', description: 'Daftar dan status baca notifikasi.' },
    { name: 'Bantuan', description: 'Kontak, FAQ, dan istilah.' },
    {
      name: 'Tugas Tambahan',
      description:
        'Alur disposisi Kepala Dinas, penunjukan tim oleh Kepala Bidang, serta pelaporan dan bukti evidence oleh pelaksana.',
    },
  ]

  const metaExample = {
    sinkron: '2026-12-12T08:12:00+08:00',
    sumber: ['SIMGAJI', 'SIMPEG'],
    requestId: 'req_mxqvyxdg',
  }

  const pegawaiExample = {
    id: 'pgw_001',
    nama: 'Rani Anggraini, S.Kom.',
    inisial: 'RA',
    nip: '19920315 201001 2 002',
    jabatan: 'Analis Kepegawaian Ahli Muda',
    unitKerja: 'Dinas Pendidikan',
    instansi: 'Pemerintah Kabupaten Gorontalo',
    statusPegawai: 'PNS aktif',
    golongan: 'III/c',
    pangkat: 'Penata',
    email: 'rani.anggraini@gorontalokab.go.id',
    telepon: '0812-3456-7890',
    alamat: 'Kabupaten Gorontalo, Gorontalo',
    idEselon: 98,
  }



  spec.paths['/health'] = {
    get: {
      tags: ['Sistem'],
      summary: 'Cek kesehatan layanan',
      description: 'Mengembalikan status layanan mock server.',
      operationId: 'getHealth',
      responses: {
        200: ok(
          'Layanan berjalan normal.',
          {
            type: 'object',
            properties: {
              data: {
                type: 'object',
                properties: {
                  status: { type: 'string', example: 'ok' },
                  versi: { type: 'string', example: '1.0.0' },
                  waktu: {
                    type: 'string',
                    format: 'date-time',
                    example: '2026-12-12T08:12:00+08:00',
                  },
                },
              },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              status: 'ok',
              versi: '1.0.0',
              waktu: '2026-12-12T08:12:00+08:00',
            },
            meta: metaExample,
          },
        ),
      },
    },
  }

  spec.paths['/app/info'] = {
    get: {
      tags: ['Aplikasi'],
      summary: 'Informasi aplikasi',
      description: 'Metadata aplikasi e-TPP dan sumber datanya.',
      operationId: 'getAppInfo',
      responses: {
        200: ok(
          'Informasi aplikasi.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/AppInfo' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              id: 'app_001',
              nama: 'e-TPP',
              deskripsi: 'Asisten pengecekan rincian TPP untuk ASN.',
              versi: '1.0.0',
              sumberData: ['SIMGAJI', 'SIMPEG'],
              hakAkses: 'read-only',
              sinkronTerakhir: '2026-12-12T08:12:00+08:00',
            },
            meta: metaExample,
          },
        ),
      },
    },
  }

  spec.paths['/login/info'] = {
    get: {
      tags: ['Aplikasi'],
      summary: 'Informasi pengguna dari sesi',
      description:
        'Mengembalikan data pegawai yang sedang terautentikasi. Pada mock server, endpoint ini mengembalikan pegawai contoh.',
      operationId: 'getLoginInfo',
      responses: {
        200: ok(
          'Informasi pengguna.',
          {
            type: 'object',
            properties: {
              data: {
                type: 'object',
                properties: {
                  user: { $ref: '#/components/schemas/Pegawai' },
                },
              },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          { data: { user: pegawaiExample }, meta: metaExample },
        ),
      },
    },
  }

  spec.paths['/profil'] = {
    get: {
      tags: ['Aplikasi'],
      summary: 'Profil pegawai',
      description: 'Data profil pegawai yang digunakan aplikasi.',
      operationId: 'getProfil',
      responses: {
        200: ok(
          'Profil pegawai.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/Pegawai' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          { data: pegawaiExample, meta: metaExample },
        ),
      },
    },
  }

  spec.paths['/tpp/ringkasan'] = {
    get: {
      tags: ['TPP'],
      summary: 'Ringkasan TPP',
      description:
        'Ringkasan TPP untuk periode terbaru atau periode yang diminta, termasuk komposisi dan ringkasan potongan.',
      operationId: 'getTppRingkasan',
      parameters: [
        {
          name: 'periode',
          in: 'query',
          required: false,
          description:
            'Periode dalam format `YYYY-MM`, label (mis. `Desember 2026`), atau singkatan (mis. `DES`).',
          schema: { type: 'string', example: '2026-12' },
        },
      ],
      responses: {
        200: ok(
          'Ringkasan TPP.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/TppRingkasan' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              periode: '2026-12',
              label: 'Desember 2026',
              status: 'disalurkan',
              tanggalSalur: '2026-12-05',
              tppBersih: 8642500,
              paguMaksimal: 9655000,
              totalPotongan: 1012500,
              perubahanPersen: -4.7,
              perubahanLabel: '−4,7% dari November',
              komposisi: {
                diterimaPersen: 89.5,
                disiplinKinerjaPersen: 6.2,
                wajibPersen: 4.3,
              },
              ringkasanPotongan: [
                {
                  kode: 'TERLAMBAT_PRESENSI',
                  label: 'Terlambat presensi',
                  detail: '2 hari · 3 & 17 Nov',
                  nominal: 300000,
                  kategori: 'disiplin_kinerja',
                },
              ],
              catatan: 'Termasuk pulang cepat & koperasi',
            },
            meta: metaExample,
          },
        ),
        404: error('Periode tidak ditemukan.', {
          code: 'PERIODE_NOT_FOUND',
          message: 'Periode tidak ditemukan.',
        }),
      },
    },
  }

  spec.paths['/tpp/estimasi'] = {
    get: {
      tags: ['TPP'],
      summary: 'Rincian estimasi TPP bulan berjalan pegawai login',
      description:
        'Rincian estimasi TPP bulan berjalan untuk pegawai yang sedang login, termasuk indikator kinerja, absensi, potongan dinamis, komposisi, dan kategori potongan.',
      operationId: 'getTppEstimasi',
      parameters: [
        {
          name: 'periode',
          in: 'query',
          required: false,
          description: 'YYYY-MM; kosong berarti bulan berjalan',
          schema: { type: 'string', example: '2026-12' },
        },
      ],
      responses: {
        200: ok(
          'Estimasi ringkasan TPP.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/TppEstimasi' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              id: 'tpp_2026_12',
              periode: '2026-12',
              label: 'Desember 2026',
              singkatan: 'DES',
              status: 'estimasi',
              tanggalSalur: null,
              paguMaksimal: 9655000,
              totalPotongan: 3451904,
              tppBersih: 5804827,
              estimasi: true,
              final: false,
              periodePerbup: {
                id: 1,
                nama: 'TPP Tahun 2026',
                nomorPerbup: 'Perbup No 12 Tahun 2026',
              },
              jabatan: 'Analis Kepegawaian Ahli Muda',
              opd: null,
              idEselon: '98',
              eselon: 'JF 98',
              rincian: {
                tppIndikator: 9256731,
                indikator: [
                  {
                    nama: 'Kinerja (e-Kinerja)',
                    kode: 'KINERJA',
                    bobot: 70,
                    cap: 100,
                    nilai: 6758500,
                  },
                  {
                    nama: 'Absen / Disiplin Kerja',
                    kode: 'ABSEN',
                    bobot: 25,
                    cap: 83.5,
                    nilai: 2015481,
                  },
                  {
                    nama: 'Absen Kegiatan',
                    kode: 'ABSEN-KEGIATAN',
                    bobot: 5,
                    cap: 100,
                    nilai: 482750,
                  },
                ],
                capKinerja: 100,
                capAbsen: 83.5,
                capAbsenKegiatan: 100,
                absenKegiatan: {
                  mode: 'bagi_rata',
                  totalKegiatan: 0,
                  hadir: 0,
                  persenPerKegiatan: 0,
                  perKegiatan: [],
                },
                absensi: {
                  mode: 'rekap_sikap',
                  totalPersen: 16.5,
                  capAbsen: 83.5,
                  totalPotonganSikap: 16.5,
                  hariKerja: 21,
                },
                potTugas: 0,
                tugasTerlambat: [],
                potTgr: 0,
                potDinamis: 3451904,
                potDinamisDetail: [
                  {
                    nama: 'BPJS Kesehatan',
                    label: '1%',
                    amt: 92567,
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
                    amt: 2896500,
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
                    amt: 462837,
                    tipe: 'persen',
                    nilai: 5,
                    dasar: 'bruto',
                    idEselon: null,
                    kelasJabatan: null,
                    aturanTarif: 'umum',
                  },
                ],
                komponenPotongan: [
                  {
                    kode: 'DINAMIS',
                    label: 'BPJS Kesehatan',
                    detail: '1%',
                    nominal: 92567,
                  },
                  {
                    kode: 'DINAMIS',
                    label: 'Kebijakan',
                    detail: '30%',
                    nominal: 2896500,
                  },
                  {
                    kode: 'DINAMIS',
                    label: 'PPh 21 (Estimasi)',
                    detail: '5%',
                    nominal: 462837,
                  },
                ],
              },
              alasanDataKurang: [],
              peringatan: [],
              komposisi: {
                diterimaPersen: 60.1,
                disiplinKinerjaPersen: 0,
                wajibPersen: 35.8,
              },
              kategori: [
                {
                  kode: 'wajib_pihak_ketiga',
                  label: 'Potongan wajib & pihak ketiga',
                  komponen: [
                    {
                      kode: 'DINAMIS',
                      label: 'BPJS Kesehatan',
                      ringkasan: '1%',
                      nominal: 92567,
                      rincian: null,
                      dasarRegulasi: null,
                      meta: null,
                    },
                    {
                      kode: 'DINAMIS',
                      label: 'Kebijakan',
                      ringkasan: '30%',
                      nominal: 2896500,
                      rincian: null,
                      dasarRegulasi: null,
                      meta: null,
                    },
                    {
                      kode: 'DINAMIS',
                      label: 'PPh 21 (Estimasi)',
                      ringkasan: '5%',
                      nominal: 462837,
                      rincian: null,
                      dasarRegulasi: null,
                      meta: null,
                    },
                  ],
                  subtotal: 3451904,
                  jumlahKomponen: 3,
                },
              ],
            },
            meta: metaExample,
          },
        ),
        404: error('Periode tidak ditemukan.', {
          code: 'PERIODE_NOT_FOUND',
          message: 'Periode tidak ditemukan.',
        }),
      },
    },
  }

  spec.paths['/tpp/riwayat'] = {
    get: {
      tags: ['TPP'],
      summary: 'Riwayat TPP tahunan',
      description:
        'Daftar periode TPP beserta ringkasan tren, nilai tertinggi, terendah, dan paginasi.',
      operationId: 'getTppRiwayat',
      parameters: [
        {
          name: 'tahun',
          in: 'query',
          required: false,
          description: 'Tahun data TPP.',
          schema: { type: 'integer', default: 2026, example: 2026 },
        },
        {
          name: 'filter',
          in: 'query',
          required: false,
          description: 'Filter periode berdasarkan potongan.',
          schema: {
            type: 'string',
            enum: ['all', 'deduction', 'none'],
            default: 'all',
          },
        },
        {
          name: 'page',
          in: 'query',
          required: false,
          schema: { type: 'integer', minimum: 1, default: 1 },
        },
        {
          name: 'per_page',
          in: 'query',
          required: false,
          schema: { type: 'integer', minimum: 1, maximum: 50, default: 12 },
        },
      ],
      responses: {
        200: ok(
          'Riwayat TPP tahunan.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/TppRiwayatData' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              ringkasan: {
                tahun: 2026,
                totalDiterima: 108058500,
                rataRataBulanan: 9004875,
              },
              tren: [
                { periode: '2026-01', label: 'Jan', tppBersih: 8950000 },
                { periode: '2026-12', label: 'Des', tppBersih: 8642500 },
              ],
              tertinggi: {
                periode: '2026-02',
                label: 'Februari',
                tppBersih: 9180000,
              },
              terendah: {
                periode: '2026-04',
                label: 'April',
                tppBersih: 8430000,
              },
              periode: [
                {
                  periode: '2026-12',
                  label: 'Desember 2026',
                  singkatan: 'DES',
                  tppBersih: 8642500,
                  totalPotongan: 1012500,
                  adaPotongan: true,
                  status: 'disalurkan',
                },
              ],
            },
            meta: {
              ...metaExample,
              page: 1,
              per_page: 12,
              total: 12,
              total_pages: 1,
            },
          },
        ),
      },
    },
  }

  const periodeParam = {
    name: 'periode',
    in: 'path',
    required: true,
    description:
      'Periode dalam format `YYYY-MM`, label, atau singkatan (mis. `2026-12`, `DES`).',
    schema: { type: 'string', example: '2026-12' },
  }

  spec.paths['/tpp/{periode}/slip'] = {
    get: {
      tags: ['TPP'],
      summary: 'Data slip TPP',
      description:
        'Data slip rincian TPP untuk periode yang sudah disalurkan.',
      operationId: 'getTppSlip',
      parameters: [periodeParam],
      responses: {
        200: ok(
          'Data slip TPP.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/SlipTpp' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
        ),
        404: error('Slip belum tersedia untuk periode ini.', {
          code: 'SLIP_NOT_AVAILABLE',
          message: 'Slip belum tersedia untuk periode ini.',
        }),
        409: error('Slip belum final karena status penyaluran belum selesai.', {
          code: 'SLIP_NOT_FINAL',
          message: 'Slip belum final karena status penyaluran belum selesai.',
        }),
      },
    },
  }


  spec.paths['/tpp/{periode}'] = {
    get: {
      tags: ['TPP'],
      summary: 'Rincian TPP per periode',
      description:
        'Rincian komponen potongan TPP per kategori untuk periode tertentu.',
      operationId: 'getTppRincian',
      parameters: [
        periodeParam,
        {
          name: 'kategori',
          in: 'query',
          required: false,
          description: 'Filter kategori potongan.',
          schema: {
            type: 'string',
            enum: ['disiplin_kinerja', 'wajib_pihak_ketiga'],
          },
        },
      ],
      responses: {
        200: ok(
          'Rincian TPP.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/TppRincian' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              periode: '2026-12',
              label: 'Desember 2026',
              status: 'disalurkan',
              tanggalSalur: '2026-12-05',
              tppBersih: 8642500,
              paguMaksimal: 9655000,
              totalPotongan: 1012500,
              komposisi: {
                diterimaPersen: 89.5,
                disiplinKinerjaPersen: 6.2,
                wajibPersen: 4.3,
              },
              kategori: [
                {
                  kode: 'disiplin_kinerja',
                  label: 'Pengurangan disiplin & kinerja',
                  subtotal: 600000,
                  jumlahKomponen: 3,
                  komponen: [
                    {
                      kode: 'TERLAMBAT_PRESENSI',
                      label: 'Terlambat presensi',
                      ringkasan: '2 hari · 3 & 17 Nov',
                      nominal: 300000,
                      rincian:
                        'Tercatat dua kali: 3 November (12 menit) dan 17 November (8 menit).',
                      dasarRegulasi: 'Ketentuan TPP instansi · Pasal 12 ayat (2)',
                      meta: {
                        jumlahHari: 2,
                        tanggal: ['2026-11-03', '2026-11-17'],
                      },
                    },
                  ],
                },
              ],
            },
            meta: metaExample,
          },
        ),
        404: error('Periode tidak ditemukan.', {
          code: 'PERIODE_NOT_FOUND',
          message: 'Periode tidak ditemukan.',
        }),
      },
    },
  }

  spec.paths['/notifikasi'] = {
    get: {
      tags: ['Notifikasi'],
      summary: 'Daftar notifikasi',
      description: 'Daftar notifikasi pengguna dengan paginasi.',
      operationId: 'getNotifikasi',
      parameters: [
        {
          name: 'belumDibaca',
          in: 'query',
          required: false,
          description: 'Jika `true`, hanya mengembalikan notifikasi yang belum dibaca.',
          schema: { type: 'boolean' },
        },
        {
          name: 'page',
          in: 'query',
          required: false,
          schema: { type: 'integer', minimum: 1, default: 1 },
        },
        {
          name: 'per_page',
          in: 'query',
          required: false,
          schema: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
        },
      ],
      responses: {
        200: ok(
          'Daftar notifikasi.',
          {
            type: 'object',
            properties: {
              data: {
                type: 'array',
                items: { $ref: '#/components/schemas/Notifikasi' },
              },
              meta: {
                type: 'object',
                properties: {
                  page: { type: 'integer', example: 1 },
                  per_page: { type: 'integer', example: 20 },
                  total: { type: 'integer', example: 3 },
                  total_pages: { type: 'integer', example: 1 },
                  belumDibaca: { type: 'integer', example: 2 },
                },
              },
            },
          },
          {
            data: [
              {
                id: 'ntf_001',
                tipe: 'success',
                ikon: 'circle-check',
                judul: 'TPP Desember telah disalurkan',
                isi: 'Rp 8.642.500 masuk ke rekening Anda pada 5 Desember.',
                tanggal: '2026-12-05',
                dibaca: false,
                tautan: 'riwayat.html',
                tone: 'bg-brand-50 text-brand',
              },
            ],
            meta: {
              page: 1,
              per_page: 20,
              total: 3,
              total_pages: 1,
              belumDibaca: 2,
            },
          },
        ),
      },
    },
  }

  spec.paths['/notifikasi/{id}/baca'] = {
    post: {
      tags: ['Notifikasi'],
      summary: 'Tandai notifikasi sudah dibaca',
      description: 'Menandai satu notifikasi sebagai sudah dibaca. Operasi idempoten.',
      operationId: 'markNotifikasiRead',
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', example: 'ntf_001' },
        },
      ],
      responses: {
        200: ok(
          'Notifikasi berhasil ditandai sudah dibaca.',
          {
            type: 'object',
            properties: {
              data: {
                type: 'object',
                properties: {
                  id: { type: 'string', example: 'ntf_001' },
                  dibaca: { type: 'boolean', example: true },
                },
              },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: { id: 'ntf_001', dibaca: true },
            meta: metaExample,
          },
        ),
        404: error('Notifikasi tidak ditemukan.', {
          code: 'NOTIFICATION_NOT_FOUND',
          message: 'Notifikasi tidak ditemukan.',
        }),
      },
    },
  }

  spec.paths['/bantuan/kontak'] = {
    get: {
      tags: ['Bantuan'],
      summary: 'Kontak bantuan',
      description: 'Informasi kontak bagian kepegawaian.',
      operationId: 'getBantuanKontak',
      responses: {
        200: ok(
          'Kontak bantuan.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/KontakBantuan' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              id: 'kontak_001',
              bagian: 'Bagian Kepegawaian',
              unit: 'Dinas Pendidikan · Kabupaten Gorontalo',
              email: 'kepegawaian@etpp.example',
              telepon: '(0435) 123456',
              jamLayanan: 'Senin–Jumat, 08.00–15.00 WITA',
              lokasi: 'Kantor Dinas, lantai 2',
            },
            meta: metaExample,
          },
        ),
      },
    },
  }

  spec.paths['/bantuan/faq'] = {
    get: {
      tags: ['Bantuan'],
      summary: 'FAQ dan istilah',
      description: 'Daftar pertanyaan umum dan kamus istilah TPP.',
      operationId: 'getBantuanFaq',
      responses: {
        200: ok(
          'Daftar FAQ dan istilah.',
          {
            type: 'object',
            properties: {
              data: {
                type: 'object',
                properties: {
                  faq: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/FaqItem' },
                  },
                  istilah: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/IstilahItem' },
                  },
                },
              },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              faq: [
                {
                  id: 'faq_001',
                  pertanyaan: 'Mengapa TPP saya berkurang?',
                  jawaban:
                    'Ada tiga kelompok potongan: disiplin dan kinerja, potongan wajib, serta pihak ketiga.',
                },
              ],
              istilah: [
                {
                  id: 'istilah_001',
                  istilah: 'Pagu Maksimal',
                  definisi: 'Batas tertinggi TPP sebelum dikurangi potongan.',
                },
              ],
            },
            meta: metaExample,
          },
        ),
      },
    },
  }

  spec.paths['/tugas-tambahan'] = {
    get: {
      tags: ['Tugas Tambahan'],
      summary: 'Daftar tugas tambahan',
      description:
        'Daftar tugas tambahan sesuai peran pengguna: Kadis melihat tugas OPD, Kabid melihat tugas yang sudah didisposisikan, dan Pelaksana melihat tugas yang ditugaskan kepadanya.',
      operationId: 'getTugasTambahan',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'status',
          in: 'query',
          required: false,
          description: 'Filter status tugas.',
          schema: {
            type: 'string',
            enum: ['belum_selesai', 'terlambat', 'selesai'],
          },
        },
        {
          name: 'page',
          in: 'query',
          required: false,
          schema: { type: 'integer', minimum: 1, default: 1 },
        },
        {
          name: 'per_page',
          in: 'query',
          required: false,
          schema: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
        },
      ],
      responses: {
        200: ok(
          'Daftar tugas tambahan.',
          {
            type: 'object',
            properties: {
              data: {
                type: 'array',
                items: { $ref: '#/components/schemas/TugasTambahanRingkas' },
              },
              meta: {
                type: 'object',
                properties: {
                  page: { type: 'integer', example: 1 },
                  per_page: { type: 'integer', example: 20 },
                  total: { type: 'integer', example: 5 },
                  total_pages: { type: 'integer', example: 1 },
                  belumSelesai: { type: 'integer', example: 4 },
                  perluDisposisi: { type: 'integer', example: 1 },
                  requestId: { type: 'string' },
                },
              },
            },
          },
          {
            data: [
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
                peranSaya: null,
                jumlahPelaksana: 0,
                daftarPelaksana: [],
                laporan: null,
              },
            ],
            meta: {
              page: 1,
              per_page: 20,
              total: 5,
              total_pages: 1,
              belumSelesai: 4,
              perluDisposisi: 1,
              requestId: 'req_mxqvyxdg',
            },
          },
        ),
        400: error('Filter status tidak valid.', {
          code: 'VALIDATION_ERROR',
          message: 'Filter status tidak valid.',
        }),
        401: error('Token tidak valid atau sudah kedaluwarsa.', {
          code: 'UNAUTHORIZED',
          message: 'Autentikasi diperlukan.',
        }),
      },
    },
  }

  spec.paths['/tugas-tambahan/{id}'] = {
    get: {
      tags: ['Tugas Tambahan'],
      summary: 'Detail tugas tambahan',
      description:
        'Detail tugas beserta disposisi, pelaksana, laporan, evidence, dan skema pemotongan TPP berjenjang.',
      operationId: 'getTugasTambahanDetail',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', example: 'tt_003' },
        },
      ],
      responses: {
        200: ok(
          'Detail tugas tambahan.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/TugasTambahanDetail' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              id: 'tt_003',
              kode: 'TT-2026-003',
              judul: 'Rekonsiliasi Data TPP dengan SIMGAJI',
              ringkasan:
                'Melakukan rekonsiliasi data potongan TPP pegawai dengan data pada aplikasi SIMGAJI periode November 2026.',
              deskripsi:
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
              catatanDisposisi:
                'Segera selesaikan rekonsiliasi. Koordinasikan dengan bendahara pengeluaran pembantu.',
              jumlahPelaksana: 2,
              daftarPelaksana: [
                {
                  id: 'pgw_001',
                  nama: 'Rani Anggraini, S.Kom.',
                  nip: '19920315 201001 2 002',
                  jabatan: 'Analis Kepegawaian Ahli Muda',
                  eselonId: 98,
                  persentase: 5,
                  status: 'selesai',
                },
              ],
              peranSaya: 'Analis Kepegawaian Ahli Muda',
              laporan: null,
              lampiran: {
                nama: 'Daftar Rekening dan Data Potongan November.pdf',
                ukuran: '890 KB',
                url: '/tugas-tambahan/tt_003/lampiran',
              },
              kaban: {
                nama: 'Drs. Hasanudin Mappalewa, M.Si.',
                nip: '19680512 199003 1 004',
                jabatan: 'Kepala Dinas Pendidikan',
                persentase: 15,
              },
              sekretaris: {
                nama: 'Dra. Sri Wahyuni, M.Pd.',
                nip: '19720308 199803 2 003',
                jabatan: 'Sekretaris Dinas Pendidikan',
                persentase: 10,
              },
              kabid: {
                nama: 'Drs. Abdul Rahman, M.Pd.',
                nip: '19750921 200003 1 002',
                jabatan: 'Kepala Bidang Pembinaan Ketenagaan',
                persentase: 10,
              },
              pelaksana: [
                {
                  id: 'pgw_001',
                  nama: 'Rani Anggraini, S.Kom.',
                  nip: '19920315 201001 2 002',
                  jabatan: 'Analis Kepegawaian Ahli Muda',
                  persentase: 5,
                  saya: true,
                },
              ],
              statusPemotongan: 'bersyarat',
              pemotongan: [
                {
                  urutan: 1,
                  jabatan: 'Kaban / Kadis',
                  nama: 'Drs. Hasanudin Mappalewa, M.Si.',
                  nip: '19680512 199003 1 004',
                  persentase: 15,
                },
                {
                  urutan: 2,
                  jabatan: 'Sekretaris',
                  nama: 'Dra. Sri Wahyuni, M.Pd.',
                  nip: '19720308 199803 2 003',
                  persentase: 10,
                },
                {
                  urutan: 3,
                  jabatan: 'Kabid',
                  nama: 'Drs. Abdul Rahman, M.Pd.',
                  nip: '19750921 200003 1 002',
                  persentase: 10,
                },
                {
                  urutan: 4,
                  jabatan: 'Pelaksana',
                  nama: 'Rani Anggraini, S.Kom., Dewi Lestari, S.E.',
                  nip: null,
                  daftar: [
                    {
                      id: 'pgw_001',
                      nama: 'Rani Anggraini, S.Kom.',
                      nip: '19920315 201001 2 002',
                      saya: true,
                    },
                  ],
                  persentase: 5,
                },
              ],
            },
            meta: metaExample,
          },
        ),
        401: error('Token tidak valid atau sudah kedaluwarsa.', {
          code: 'UNAUTHORIZED',
          message: 'Autentikasi diperlukan.',
        }),
        403: error('Pengguna tidak berhak mengakses tugas ini.', {
          code: 'FORBIDDEN',
          message: 'Anda tidak berhak mengakses tugas tambahan ini.',
        }),
        404: error('Tugas tambahan tidak ditemukan.', {
          code: 'TUGAS_NOT_FOUND',
          message: 'Tugas tambahan tidak ditemukan.',
        }),
      },
    },
  }

  spec.paths['/pegawai'] = {
    get: {
      tags: ['Tugas Tambahan'],
      summary: 'Pencarian referensi pegawai',
      description:
        'Mencari pegawai aktif berdasarkan nama, NIP, jabatan, atau kode eselon untuk pemilihan tim pelaksana. Hanya untuk Kabid.',
      operationId: 'cariPegawaiPelaksana',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'q',
          in: 'query',
          required: false,
          description: 'Kata kunci pencarian.',
          schema: { type: 'string' },
        },
        {
          name: 'eselon',
          in: 'query',
          required: false,
          description: 'Filter kode eselon, boleh dipisah koma.',
          schema: { type: 'string', example: '41,98,99' },
        },
        {
          name: 'page',
          in: 'query',
          required: false,
          schema: { type: 'integer', minimum: 1, default: 1 },
        },
        {
          name: 'per_page',
          in: 'query',
          required: false,
          schema: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
        },
      ],
      responses: {
        200: ok(
          'Daftar pegawai yang cocok.',
          {
            type: 'object',
            properties: {
              data: {
                type: 'array',
                items: { $ref: '#/components/schemas/PegawaiReferensi' },
              },
              meta: {
                type: 'object',
                properties: {
                  page: { type: 'integer', example: 1 },
                  per_page: { type: 'integer', example: 20 },
                  total: { type: 'integer', example: 1 },
                  total_pages: { type: 'integer', example: 1 },
                  requestId: { type: 'string' },
                },
              },
            },
          },
          {
            data: [
              {
                id: 'pgw_001',
                nama: 'Rani Anggraini, S.Kom.',
                nip: '19920315 201001 2 002',
                jabatan: 'Analis Kepegawaian Ahli Muda',
                eselonId: 98,
                eselonLabel: 'JF Penyetaraan / Khusus (98)',
                eselonShort: 'JF 98',
              },
            ],
            meta: {
              page: 1,
              per_page: 20,
              total: 1,
              total_pages: 1,
              requestId: 'req_mxqvyxdg',
            },
          },
        ),
        400: error('Kode eselon tidak valid.', {
          code: 'VALIDATION_ERROR',
          message: 'Kode eselon tidak valid.',
        }),
        401: error('Token tidak valid atau sudah kedaluwarsa.', {
          code: 'UNAUTHORIZED',
          message: 'Autentikasi diperlukan.',
        }),
        403: error('Pengguna bukan Kepala Bidang.', {
          code: 'FORBIDDEN',
          message: 'Hanya Kepala Bidang yang dapat mencari referensi pegawai.',
        }),
      },
    },
  }

  spec.paths['/tugas-tambahan/{id}/disposisi'] = {
    post: {
      tags: ['Tugas Tambahan'],
      summary: 'Kirim disposisi Kepala Dinas',
      description:
        'Menerima tugas dan meneruskan disposisi ke Sekretaris dan/atau Kepala Bidang. Disposisi terkunci setelah berhasil dikirim.',
      operationId: 'kirimDisposisiTugasTambahan',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', example: 'tt_001' },
        },
      ],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/DisposisiRequest' },
            example: {
              penerima: ['sekretaris', 'kabid'],
              catatan:
                'Mohon utamakan penyusunan data capaian kinerja.',
            },
          },
        },
      },
      responses: {
        200: ok(
          'Disposisi berhasil dikirim.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/TugasTambahanDetail' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              id: 'tt_001',
              disposisi: {
                diterimaKadis: true,
                penerima: ['sekretaris', 'kabid'],
                catatan:
                  'Mohon utamakan penyusunan data capaian kinerja.',
              },
            },
            meta: metaExample,
          },
        ),
        400: error('Data disposisi tidak valid.', {
          code: 'VALIDATION_ERROR',
          message: 'Pilih minimal 1 penerima disposisi.',
        }),
        401: error('Token tidak valid atau sudah kedaluwarsa.', {
          code: 'UNAUTHORIZED',
          message: 'Autentikasi diperlukan.',
        }),
        403: error('Pengguna bukan Kepala Dinas.', {
          code: 'FORBIDDEN',
          message: 'Hanya Kepala Dinas yang dapat meneruskan disposisi.',
        }),
        404: error('Tugas tambahan tidak ditemukan.', {
          code: 'TUGAS_NOT_FOUND',
          message: 'Tugas tambahan tidak ditemukan.',
        }),
        409: error('Disposisi sudah dikirim.', {
          code: 'DISPOSISI_SUDAH_DIKIRIM',
          message: 'Disposisi tugas tambahan ini sudah dikirim dan terkunci.',
        }),
      },
    },
  }

  spec.paths['/tugas-tambahan/{id}/pelaksana'] = {
    put: {
      tags: ['Tugas Tambahan'],
      summary: 'Tetapkan atau perbarui tim pelaksana',
      description:
        'Kabid mengganti daftar pelaksana. Status pelaksana lama yang tetap dipertahankan; pelaksana baru berstatus proses.',
      operationId: 'tetapkanPelaksanaTugasTambahan',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', example: 'tt_002' },
        },
      ],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['pelaksanaIds'],
              properties: {
                pelaksanaIds: {
                  type: 'array',
                  minItems: 1,
                  items: { type: 'string', example: 'pgw_001' },
                },
              },
            },
            example: { pelaksanaIds: ['pgw_001', 'pgw_005'] },
          },
        },
      },
      responses: {
        200: ok(
          'Tim pelaksana tersimpan.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/TugasTambahanDetail' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              id: 'tt_002',
              jumlahPelaksana: 2,
              daftarPelaksana: [
                {
                  id: 'pgw_001',
                  nama: 'Rani Anggraini, S.Kom.',
                  status: 'proses',
                },
              ],
            },
            meta: metaExample,
          },
        ),
        400: error('Daftar pelaksana tidak valid.', {
          code: 'VALIDATION_ERROR',
          message: 'Pilih minimal 1 pegawai sebagai pelaksana.',
        }),
        401: error('Token tidak valid atau sudah kedaluwarsa.', {
          code: 'UNAUTHORIZED',
          message: 'Autentikasi diperlukan.',
        }),
        403: error('Panel penugasan terkunci atau pengguna bukan Kabid.', {
          code: 'PANEL_PENUGASAN_TERKUNCI',
          message:
            'Panel penugasan terkunci karena disposisi belum diteruskan ke Kepala Bidang.',
        }),
        404: error('Tugas tambahan tidak ditemukan.', {
          code: 'TUGAS_NOT_FOUND',
          message: 'Tugas tambahan tidak ditemukan.',
        }),
        409: error('Tugas sudah selesai.', {
          code: 'TUGAS_SUDAH_SELESAI',
          message: 'Tugas yang sudah selesai tidak dapat diubah tim pelaksananya.',
        }),
      },
    },
  }

  spec.paths['/tugas-tambahan/{id}/laporan'] = {
    post: {
      tags: ['Tugas Tambahan'],
      summary: 'Kirim laporan dan evidence',
      description:
        'Pelaksana mengirim ringkasan hasil pekerjaan dan minimal 1 evidence. Setelah berhasil, status tugas menjadi selesai dan seluruh pelaksana berstatus selesai.',
      operationId: 'kirimLaporanTugasTambahan',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', example: 'tt_003' },
        },
      ],
      requestBody: {
        required: true,
        content: {
          'multipart/form-data': {
            schema: {
              type: 'object',
              required: ['catatan', 'evidence'],
              properties: {
                catatan: {
                  type: 'string',
                  minLength: 1,
                  maxLength: 1000,
                },
                evidence: {
                  type: 'array',
                  minItems: 1,
                  items: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
      },
      responses: {
        201: ok(
          'Laporan berhasil dikirim.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/TugasTambahanDetail' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              id: 'tt_003',
              status: 'selesai',
              laporan: {
                catatan: 'Rekonsiliasi selesai.',
                waktuSelesai: '2026-12-28T10:15:00+08:00',
                evidence: [
                  {
                    id: 'ev_01JHG2A3B4C5D6E7F8G9H0J1K2',
                    namaFile: 'laporan-rekonsiliasi.pdf',
                    tipeFile: 'application/pdf',
                    ukuran: 1843200,
                    url: '/tugas-tambahan/tt_003/evidence/ev_01JHG2A3B4C5D6E7F8G9H0J1K2',
                  },
                ],
              },
            },
            meta: metaExample,
          },
        ),
        400: error('Field laporan tidak valid.', {
          code: 'VALIDATION_ERROR',
          message: 'Ringkasan hasil pekerjaan wajib diisi.',
        }),
        401: error('Token tidak valid atau sudah kedaluwarsa.', {
          code: 'UNAUTHORIZED',
          message: 'Autentikasi diperlukan.',
        }),
        403: error('Pengguna bukan pelaksana tugas ini.', {
          code: 'FORBIDDEN',
          message: 'Anda tidak terdaftar sebagai pelaksana tugas tambahan ini.',
        }),
        404: error('Tugas tambahan tidak ditemukan.', {
          code: 'TUGAS_NOT_FOUND',
          message: 'Tugas tambahan tidak ditemukan.',
        }),
        409: error('Laporan sudah dikirim atau pelaksana belum ditetapkan.', {
          code: 'TUGAS_SUDAH_SELESAI',
          message: 'Laporan untuk tugas tambahan ini sudah dikirim.',
        }),
        413: error('Ukuran upload melebihi batas.', {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Ukuran total upload melebihi batas server.',
        }),
        415: error('Tipe konten tidak didukung.', {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Upload laporan harus menggunakan multipart/form-data.',
        }),
        422: error('Evidence tidak valid.', {
          code: 'EVIDENCE_INVALID',
          message: 'Satu atau lebih bukti evidence tidak valid.',
        }),
      },
    },
    delete: {
      tags: ['Tugas Tambahan'],
      summary: 'Batalkan laporan untuk revisi',
      description:
        'Mengembalikan status tugas menjadi belum selesai, menghapus laporan aktif, dan mengembalikan seluruh pelaksana ke status proses.',
      operationId: 'batalkanLaporanTugasTambahan',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', example: 'tt_003' },
        },
      ],
      responses: {
        200: ok(
          'Laporan dibatalkan.',
          {
            type: 'object',
            properties: {
              data: { $ref: '#/components/schemas/TugasTambahanDetail' },
              meta: { $ref: '#/components/schemas/Meta' },
            },
          },
          {
            data: {
              id: 'tt_003',
              status: 'belum_selesai',
              laporan: null,
              daftarPelaksana: [
                {
                  id: 'pgw_001',
                  nama: 'Rani Anggraini, S.Kom.',
                  status: 'proses',
                },
              ],
            },
            meta: metaExample,
          },
        ),
        401: error('Token tidak valid atau sudah kedaluwarsa.', {
          code: 'UNAUTHORIZED',
          message: 'Autentikasi diperlukan.',
        }),
        403: error('Pengguna bukan pelaksana tugas ini.', {
          code: 'FORBIDDEN',
          message: 'Anda tidak terdaftar sebagai pelaksana tugas tambahan ini.',
        }),
        404: error('Tugas tambahan tidak ditemukan.', {
          code: 'TUGAS_NOT_FOUND',
          message: 'Tugas tambahan tidak ditemukan.',
        }),
        409: error('Tidak ada laporan aktif.', {
          code: 'LAPORAN_TIDAK_ADA',
          message: 'Tidak ada laporan aktif untuk dibatalkan.',
        }),
      },
    },
  }

  spec.paths['/tugas-tambahan/{id}/evidence/{evidenceId}'] = {
    get: {
      tags: ['Tugas Tambahan'],
      summary: 'Unduh evidence',
      description:
        'Mengunduh bukti evidence secara terautentikasi. Pengguna harus berhak melihat detail tugas.',
      operationId: 'getEvidenceTugasTambahan',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', example: 'tt_004' },
        },
        {
          name: 'evidenceId',
          in: 'path',
          required: true,
          schema: { type: 'string', example: 'ev_tt004_001' },
        },
      ],
      responses: {
        200: {
          description: 'Berkas evidence.',
          content: {
            'application/octet-stream': {
              schema: { type: 'string', format: 'binary' },
            },
          },
        },
        401: error('Token tidak valid atau sudah kedaluwarsa.', {
          code: 'UNAUTHORIZED',
          message: 'Autentikasi diperlukan.',
        }),
        403: error('Pengguna tidak berhak mengakses evidence.', {
          code: 'FORBIDDEN',
          message: 'Anda tidak berhak mengakses evidence tugas ini.',
        }),
        404: error('Evidence tidak ditemukan.', {
          code: 'EVIDENCE_NOT_FOUND',
          message: 'Bukti evidence tidak ditemukan.',
        }),
      },
    },
  }

  spec.paths['/tugas-tambahan/{id}/lampiran'] = {
    get: {
      tags: ['Tugas Tambahan'],
      summary: 'Unduh lampiran pendukung',
      description:
        'Mengunduh lampiran pendukung dari admin. Pengguna harus berhak melihat detail tugas.',
      operationId: 'getLampiranTugasTambahan',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', example: 'tt_001' },
        },
      ],
      responses: {
        200: {
          description: 'Berkas lampiran.',
          content: {
            'application/octet-stream': {
              schema: { type: 'string', format: 'binary' },
            },
          },
        },
        401: error('Token tidak valid atau sudah kedaluwarsa.', {
          code: 'UNAUTHORIZED',
          message: 'Autentikasi diperlukan.',
        }),
        403: error('Pengguna tidak berhak mengakses lampiran.', {
          code: 'FORBIDDEN',
          message: 'Anda tidak berhak mengakses lampiran tugas ini.',
        }),
        404: error('Lampiran tidak ditemukan.', {
          code: 'LAMPIRAN_NOT_FOUND',
          message: 'Tugas tambahan tidak memiliki lampiran.',
        }),
      },
    },
  }

  spec.components.schemas = {
    ...spec.components.schemas,
    Meta: metaSchema(),
    Pegawai: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'pgw_001' },
        nama: { type: 'string', example: 'Rani Anggraini, S.Kom.' },
        inisial: { type: 'string', example: 'RA' },
        nip: { type: 'string', example: '19920315 201001 2 002' },
        jabatan: { type: 'string', example: 'Analis Kepegawaian Ahli Muda' },
        unitKerja: { type: 'string', example: 'Dinas Pendidikan' },
        instansi: { type: 'string', example: 'Pemerintah Kabupaten Gorontalo' },
        statusPegawai: { type: 'string', example: 'PNS aktif' },
        golongan: { type: 'string', example: 'III/c' },
        pangkat: { type: 'string', example: 'Penata' },
        email: { type: 'string', format: 'email' },
        telepon: { type: 'string' },
        alamat: { type: 'string' },
        idEselon: { type: 'integer', example: 98 },
      },
    },
    AppInfo: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'app_001' },
        nama: { type: 'string', example: 'e-TPP' },
        deskripsi: { type: 'string' },
        versi: { type: 'string', example: '1.0.0' },
        sumberData: {
          type: 'array',
          items: { type: 'string' },
          example: ['SIMGAJI', 'SIMPEG'],
        },
        hakAkses: { type: 'string', example: 'read-only' },
        sinkronTerakhir: { type: 'string', format: 'date-time' },
      },
    },
    KomposisiTpp: {
      type: 'object',
      properties: {
        diterimaPersen: { type: 'number', example: 89.5 },
        disiplinKinerjaPersen: { type: 'number', example: 6.2 },
        wajibPersen: { type: 'number', example: 4.3 },
      },
    },
    RingkasanPotongan: {
      type: 'object',
      properties: {
        kode: { type: 'string', example: 'TERLAMBAT_PRESENSI' },
        label: { type: 'string', example: 'Terlambat presensi' },
        detail: { type: 'string', example: '2 hari · 3 & 17 Nov' },
        nominal: { type: 'integer', example: 300000 },
        kategori: {
          type: 'string',
          enum: ['disiplin_kinerja', 'wajib_pihak_ketiga'],
        },
      },
    },
    TppRingkasan: {
      type: 'object',
      properties: {
        periode: { type: 'string', example: '2026-12' },
        label: { type: 'string', example: 'Desember 2026' },
        status: {
          type: 'string',
          enum: ['disalurkan', 'diproses', 'belum'],
        },
        tanggalSalur: { type: 'string', format: 'date', example: '2026-12-05' },
        tppBersih: { type: 'integer', example: 8642500 },
        paguMaksimal: { type: 'integer', example: 9655000 },
        totalPotongan: { type: 'integer', example: 1012500 },
        perubahanPersen: { type: 'number', example: -4.7 },
        perubahanLabel: { type: 'string', nullable: true },
        komposisi: { $ref: '#/components/schemas/KomposisiTpp' },
        ringkasanPotongan: {
          type: 'array',
          items: { $ref: '#/components/schemas/RingkasanPotongan' },
        },
        catatan: { type: 'string' },
      },
    },
    TppEstimasi: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'tpp_2026_12' },
        periode: { type: 'string', example: '2026-12' },
        label: { type: 'string', example: 'Desember 2026' },
        singkatan: { type: 'string', example: 'DES' },
        status: { type: 'string', enum: ['estimasi', 'final'] },
        tanggalSalur: { type: 'string', format: 'date', nullable: true },
        paguMaksimal: { type: 'number', nullable: true },
        totalPotongan: { type: 'number', nullable: true },
        tppBersih: { type: 'number', nullable: true },
        estimasi: { type: 'boolean' },
        final: { type: 'boolean' },
        periodePerbup: {
          type: 'object',
          nullable: true,
          properties: {
            id: { type: 'integer', example: 1 },
            nama: { type: 'string', example: 'TPP Tahun 2026' },
            nomorPerbup: {
              type: 'string',
              example: 'Perbup No 12 Tahun 2026',
            },
          },
        },
        jabatan: { type: 'string', nullable: true },
        opd: { type: 'string', nullable: true },
        idEselon: { type: 'string', nullable: true },
        eselon: { type: 'string', nullable: true },
        rincian: {
          type: 'object',
          nullable: true,
          properties: {
            tppIndikator: { type: 'number', example: 9256731 },
            indikator: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  nama: { type: 'string', example: 'Kinerja (e-Kinerja)' },
                  kode: { type: 'string', example: 'KINERJA' },
                  bobot: { type: 'number', example: 70 },
                  cap: { type: 'number', example: 100 },
                  nilai: { type: 'number', example: 6758500 },
                },
              },
            },
            capKinerja: { type: 'number', nullable: true },
            capAbsen: { type: 'number', nullable: true },
            capAbsenKegiatan: { type: 'number', nullable: true },
            absenKegiatan: {
              type: 'object',
              nullable: true,
              properties: {
                mode: { type: 'string', example: 'bagi_rata' },
                totalKegiatan: { type: 'integer', example: 0 },
                hadir: { type: 'integer', example: 0 },
                persenPerKegiatan: { type: 'number', example: 0 },
                perKegiatan: { type: 'array', items: { type: 'object' } },
              },
            },
            absensi: {
              type: 'object',
              nullable: true,
              properties: {
                mode: { type: 'string', example: 'rekap_sikap' },
                totalPersen: { type: 'number', example: 16.5 },
                capAbsen: { type: 'number', example: 83.5 },
                totalPotonganSikap: { type: 'number', example: 16.5 },
                hariKerja: { type: 'integer', example: 21 },
              },
            },
            potTugas: { type: 'number', example: 0 },
            tugasTerlambat: { type: 'array', items: { type: 'object' } },
            potTgr: { type: 'number', example: 0 },
            potDinamis: { type: 'number', example: 3451904 },
            potDinamisDetail: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  nama: { type: 'string', example: 'BPJS Kesehatan' },
                  label: { type: 'string', nullable: true, example: '1%' },
                  amt: { type: 'number', example: 92567 },
                  tipe: { type: 'string', example: 'persen' },
                  nilai: { type: 'number', example: 1 },
                  dasar: { type: 'string', example: 'bruto' },
                  idEselon: { type: 'string', nullable: true },
                  kelasJabatan: { type: 'string', nullable: true },
                  aturanTarif: { type: 'string', example: 'umum' },
                },
              },
            },
            komponenPotongan: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  kode: { type: 'string', example: 'DINAMIS' },
                  label: { type: 'string', example: 'BPJS Kesehatan' },
                  detail: { type: 'string', nullable: true, example: '1%' },
                  nominal: { type: 'number', example: 92567 },
                },
              },
            },
          },
        },
        alasanDataKurang: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              field: { type: 'string' },
              alasan: { type: 'string' },
            },
          },
        },
        peringatan: {
          type: 'array',
          items: { type: 'string' },
        },
        komposisi: {
          type: 'object',
          properties: {
            diterimaPersen: { type: 'number', example: 60.1 },
            disiplinKinerjaPersen: { type: 'number', example: 0 },
            wajibPersen: { type: 'number', example: 35.8 },
          },
        },
        kategori: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              kode: { type: 'string', example: 'wajib_pihak_ketiga' },
              label: {
                type: 'string',
                example: 'Potongan wajib & pihak ketiga',
              },
              komponen: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    kode: { type: 'string', example: 'DINAMIS' },
                    label: { type: 'string', example: 'BPJS Kesehatan' },
                    ringkasan: { type: 'string', nullable: true, example: '1%' },
                    nominal: { type: 'number', example: 92567 },
                    rincian: { type: 'string', nullable: true },
                    dasarRegulasi: { type: 'string', nullable: true },
                    meta: { type: 'object', nullable: true },
                  },
                },
              },
              subtotal: { type: 'number', example: 3451904 },
              jumlahKomponen: { type: 'integer', example: 3 },
            },
          },
        },
      },
    },
    TppRiwayatData: {
      type: 'object',
      properties: {
        ringkasan: {
          type: 'object',
          properties: {
            tahun: { type: 'integer', example: 2026 },
            totalDiterima: { type: 'integer', example: 108058500 },
            rataRataBulanan: { type: 'integer', example: 9004875 },
          },
        },
        tren: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              periode: { type: 'string', example: '2026-12' },
              label: { type: 'string', example: 'Des' },
              tppBersih: { type: 'integer', example: 8642500 },
            },
          },
        },
        tertinggi: {
          nullable: true,
          type: 'object',
          properties: {
            periode: { type: 'string', example: '2026-02' },
            label: { type: 'string', example: 'Februari' },
            tppBersih: { type: 'integer', example: 9180000 },
          },
        },
        terendah: {
          nullable: true,
          type: 'object',
          properties: {
            periode: { type: 'string', example: '2026-04' },
            label: { type: 'string', example: 'April' },
            tppBersih: { type: 'integer', example: 8430000 },
          },
        },
        periode: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              periode: { type: 'string', example: '2026-12' },
              label: { type: 'string', example: 'Desember 2026' },
              singkatan: { type: 'string', example: 'DES' },
              tppBersih: { type: 'integer', example: 8642500 },
              totalPotongan: { type: 'integer', example: 1012500 },
              adaPotongan: { type: 'boolean', example: true },
              status: {
                type: 'string',
                enum: ['disalurkan', 'diproses', 'belum'],
              },
            },
          },
        },
      },
    },
    KomponenPotongan: {
      type: 'object',
      properties: {
        kode: { type: 'string', example: 'TERLAMBAT_PRESENSI' },
        label: { type: 'string', example: 'Terlambat presensi' },
        ringkasan: { type: 'string' },
        nominal: { type: 'integer', example: 300000 },
        rincian: { type: 'string' },
        dasarRegulasi: { type: 'string' },
        meta: { type: 'object', additionalProperties: true },
      },
    },
    KategoriRincian: {
      type: 'object',
      properties: {
        kode: {
          type: 'string',
          enum: ['disiplin_kinerja', 'wajib_pihak_ketiga'],
        },
        label: { type: 'string' },
        subtotal: { type: 'integer', example: 600000 },
        jumlahKomponen: { type: 'integer', example: 3 },
        komponen: {
          type: 'array',
          items: { $ref: '#/components/schemas/KomponenPotongan' },
        },
      },
    },
    TppRincian: {
      type: 'object',
      properties: {
        periode: { type: 'string', example: '2026-12' },
        label: { type: 'string', example: 'Desember 2026' },
        status: {
          type: 'string',
          enum: ['disalurkan', 'diproses', 'belum'],
        },
        tanggalSalur: { type: 'string', format: 'date' },
        tppBersih: { type: 'integer', example: 8642500 },
        paguMaksimal: { type: 'integer', example: 9655000 },
        totalPotongan: { type: 'integer', example: 1012500 },
        komposisi: { $ref: '#/components/schemas/KomposisiTpp' },
        kategori: {
          type: 'array',
          items: { $ref: '#/components/schemas/KategoriRincian' },
        },
      },
    },
    SlipTpp: {
      type: 'object',
      properties: {
        instansi: {
          type: 'object',
          properties: {
            pemerintah: { type: 'string' },
            unit: { type: 'string' },
          },
        },
        pegawai: {
          type: 'object',
          properties: {
            nama: { type: 'string' },
            nip: { type: 'string' },
            jabatan: { type: 'string' },
            unitKerja: { type: 'string' },
          },
        },
        periode: { type: 'string', example: '2026-12' },
        label: { type: 'string', example: 'Desember 2026' },
        paguMaksimal: { type: 'integer', example: 9655000 },
        kategori: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              kode: { type: 'string' },
              label: { type: 'string' },
              subtotal: { type: 'integer' },
              komponen: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    nominal: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
        tppBersih: { type: 'integer', example: 8642500 },
        tanggalTransfer: { type: 'string', format: 'date' },
        kodeVerifikasi: { type: 'string' },
        penandatangan: {
          type: 'object',
          properties: {
            bendaharaPengeluaran: { type: 'string', nullable: true },
            penerima: { type: 'string' },
          },
        },
        catatan: { type: 'string' },
      },
    },
    Notifikasi: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'ntf_001' },
        tipe: {
          type: 'string',
          enum: ['success', 'info', 'warning', 'error'],
        },
        ikon: { type: 'string', example: 'circle-check' },
        judul: { type: 'string' },
        isi: { type: 'string' },
        tanggal: { type: 'string', format: 'date' },
        dibaca: { type: 'boolean' },
        tautan: { type: 'string', nullable: true },
        tone: { type: 'string' },
      },
    },
    KontakBantuan: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'kontak_001' },
        bagian: { type: 'string' },
        unit: { type: 'string' },
        email: { type: 'string', format: 'email' },
        telepon: { type: 'string' },
        jamLayanan: { type: 'string' },
        lokasi: { type: 'string' },
      },
    },
    FaqItem: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'faq_001' },
        pertanyaan: { type: 'string' },
        jawaban: { type: 'string' },
      },
    },
    IstilahItem: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'istilah_001' },
        istilah: { type: 'string' },
        definisi: { type: 'string' },
      },
    },
    Disposisi: {
      type: 'object',
      properties: {
        diterimaKadis: { type: 'boolean', example: true },
        penerima: {
          type: 'array',
          items: { type: 'string', enum: ['sekretaris', 'kabid'] },
          example: ['sekretaris', 'kabid'],
        },
        catatan: { type: 'string', example: 'Mohon segera ditindaklanjuti.' },
      },
    },
    DisposisiRequest: {
      type: 'object',
      required: ['penerima'],
      properties: {
        penerima: {
          type: 'array',
          minItems: 1,
          uniqueItems: true,
          items: { type: 'string', enum: ['sekretaris', 'kabid'] },
        },
        catatan: { type: 'string', maxLength: 500 },
      },
    },
    PegawaiReferensi: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'pgw_001' },
        nama: { type: 'string', example: 'Rani Anggraini, S.Kom.' },
        nip: { type: 'string', example: '19920315 201001 2 002' },
        jabatan: { type: 'string', example: 'Analis Kepegawaian Ahli Muda' },
        eselonId: { type: 'integer', example: 98 },
        eselonLabel: { type: 'string', example: 'JF Penyetaraan / Khusus (98)' },
        eselonShort: { type: 'string', example: 'JF 98' },
      },
    },
    TugasTambahanRingkas: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'tt_001' },
        kode: { type: 'string', example: 'TT-2026-001' },
        judul: { type: 'string' },
        ringkasan: { type: 'string' },
        opd: { type: 'string' },
        bidang: { type: 'string' },
        prioritas: {
          type: 'string',
          enum: ['tinggi', 'sedang', 'rendah'],
        },
        tanggalMulai: { type: 'string', format: 'date' },
        tenggatWaktu: { type: 'string', format: 'date-time' },
        status: {
          type: 'string',
          enum: ['belum_selesai', 'terlambat', 'selesai'],
        },
        disposisi: { $ref: '#/components/schemas/Disposisi' },
        peranSaya: { type: 'string', nullable: true },
        jumlahPelaksana: { type: 'integer', example: 0 },
        daftarPelaksana: {
          type: 'array',
          items: { $ref: '#/components/schemas/TugasPelaksana' },
        },
        laporan: {
          nullable: true,
          allOf: [{ $ref: '#/components/schemas/TugasLaporan' }],
        },
      },
    },
    TugasPejabat: {
      type: 'object',
      properties: {
        nama: { type: 'string' },
        nip: { type: 'string' },
        jabatan: { type: 'string' },
        persentase: { type: 'number', example: 15 },
      },
    },
    TugasPelaksana: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'pgw_001' },
        nama: { type: 'string' },
        nip: { type: 'string' },
        jabatan: { type: 'string' },
        eselonId: { type: 'integer', example: 98 },
        persentase: { type: 'number', example: 5 },
        status: { type: 'string', enum: ['proses', 'selesai'] },
        saya: { type: 'boolean' },
      },
    },
    TugasPemotongan: {
      type: 'object',
      properties: {
        urutan: { type: 'integer', example: 1 },
        jabatan: { type: 'string', example: 'Kaban / Kadis' },
        nama: { type: 'string', nullable: true },
        nip: { type: 'string', nullable: true },
        persentase: { type: 'number', example: 15 },
        daftar: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              nama: { type: 'string' },
              nip: { type: 'string' },
              saya: { type: 'boolean' },
            },
          },
        },
      },
    },
    TugasEvidence: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'ev_01JHG2A3B4C5D6E7F8G9H0J1K2' },
        namaFile: { type: 'string', example: 'laporan-rekonsiliasi.pdf' },
        tipeFile: { type: 'string', example: 'application/pdf' },
        ukuran: { type: 'integer', example: 1843200 },
        url: {
          type: 'string',
          example: '/tugas-tambahan/tt_003/evidence/ev_01JHG2A3B4C5D6E7F8G9H0J1K2',
        },
      },
    },
    TugasLaporan: {
      nullable: true,
      type: 'object',
      properties: {
        catatan: { type: 'string' },
        waktuSelesai: { type: 'string', format: 'date-time' },
        evidence: {
          type: 'array',
          items: { $ref: '#/components/schemas/TugasEvidence' },
        },
        ringkasanHasil: { type: 'string', description: 'Alias kompatibilitas UI.' },
        tanggalSelesai: {
          type: 'string',
          format: 'date-time',
          description: 'Alias kompatibilitas UI.',
        },
        bukti: {
          nullable: true,
          allOf: [{ $ref: '#/components/schemas/TugasEvidence' }],
          description: 'Alias kompatibilitas UI untuk evidence pertama.',
        },
        statusVerifikasi: {
          type: 'string',
          enum: ['menunggu', 'disetujui', 'ditolak'],
        },
      },
    },
    TugasTambahanDetail: {
      allOf: [
        { $ref: '#/components/schemas/TugasTambahanRingkas' },
        {
          type: 'object',
          properties: {
            deskripsi: { type: 'string' },
            catatanDisposisi: { type: 'string', nullable: true },
            lampiran: {
              nullable: true,
              type: 'object',
              properties: {
                nama: { type: 'string' },
                ukuran: { type: 'string' },
                url: { type: 'string' },
              },
            },
            kaban: { $ref: '#/components/schemas/TugasPejabat' },
            sekretaris: { $ref: '#/components/schemas/TugasPejabat' },
            kabid: { $ref: '#/components/schemas/TugasPejabat' },
            pelaksana: {
              type: 'array',
              items: { $ref: '#/components/schemas/TugasPelaksana' },
            },
            statusPemotongan: {
              type: 'string',
              enum: ['bersyarat', 'berlaku', 'tidak_berlaku'],
            },
            pemotongan: {
              type: 'array',
              items: { $ref: '#/components/schemas/TugasPemotongan' },
            },
          },
        },
      ],
    },
  }

  return spec
}

module.exports = { buildOpenApi }
