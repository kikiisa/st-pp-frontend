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
      'Mencakup endpoint biometrik perangkat WebAuthn serta endpoint data TPP, notifikasi, dan bantuan yang disimulasikan dari `mock/db.json`.',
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

  spec.paths['/tpp/{periode}/slip/pdf'] = {
    get: {
      tags: ['TPP'],
      summary: 'Unduh slip TPP (PDF)',
      description:
        'Mengunduh slip rincian TPP dalam format PDF untuk periode yang sudah disalurkan.',
      operationId: 'getTppSlipPdf',
      parameters: [periodeParam],
      responses: {
        200: {
          description: 'Berkas PDF slip TPP.',
          headers: {
            'Content-Disposition': {
              schema: { type: 'string' },
              description: 'Nama berkas unduhan, mis. `attachment; filename="slip-tpp-2026-12.pdf"`.',
            },
          },
          content: {
            'application/pdf': {
              schema: { type: 'string', format: 'binary' },
            },
          },
        },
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
  }

  return spec
}

module.exports = { buildOpenApi }
