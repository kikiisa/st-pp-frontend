# API Spec — e-TPP Mobile

Spesifikasi API untuk aplikasi **e-TPP** (Transparansi Tambahan Penghasilan Pegawai) Kabupaten Gorontalo. Dokumen ini diturunkan dari prototipe antarmuka: `index.html` (splash), `auth.html` (masuk SSO), `beranda.html`, `riwayat.html`, `rincian.html`, `slip.html`, `profil.html`, dan `bantuan.html`.

---

## 1. Ringkasan

| Item | Nilai |
| --- | --- |
| Nama layanan | e-TPP API |
| Versi | `v1` |
| Base URL (produksi) | `https://api.etpp.gorontalokab.go.id/v1` |
| Base URL (staging) | `https://api-staging.etpp.gorontalokab.go.id/v1` |
| Format | JSON (`application/json; charset=utf-8`) |
| Autentikasi | Bearer JWT (hasil SSO Kabupaten Gorontalo) |
| Sifat data | **Read-only** untuk data TPP/kepegawaian |
| Sumber data | SIMGAJI & SIMPEG (sinkronisasi berkala) |

Aplikasi adalah **asisten pengecekan rincian TPP** dan tidak menulis/mengubah data apa pun (tidak ada presensi, LKH, cuti, atau pengajuan banding). Endpoint yang disediakan hanya untuk membaca, kecuali sesi autentikasi dan penandaan notifikasi.

---

## 2. Prinsip & Batasan

- **Read-only**: tidak ada endpoint `POST/PUT/PATCH/DELETE` untuk data kepegawaian atau nominal TPP.
- **Sumber kebenaran**: seluruh angka berasal dari SIMGAJI/SIMPEG. API tidak melakukan perhitungan ulang; hanya menyajikan nilai yang sudah tersinkron.
- **Audit**: setiap respons menyertakan `meta.sinkron` (waktu sinkronisasi terakhir).
- **Tanpa input pengguna**: sanggahan/banding dilakukan di kanal resmi kepegawaian, bukan lewat API ini.
- **Privasi**: setiap pengguna hanya dapat mengakses data miliknya sendiri (berdasarkan subjek token).

---

## 3. Autentikasi & Otorisasi

Autentikasi menggunakan **SSO Kabupaten Gorontalo** (OAuth 2.0 / OIDC). Alur:

1. Aplikasi membuka `GET /auth/sso/login` → redirect ke penyedia SSO.
2. Setelah pengguna terautentikasi, SSO mengembalikan `code` ke `GET /auth/sso/callback`.
3. Server menukar `code` menjadi `access_token` + `refresh_token`.
4. Seluruh panggilan berikutnya memakai header `Authorization: Bearer <access_token>`.

Fallback **NIP + PIN** (disebut pada dialog logout) menggunakan endpoint `/auth/pin/login`.

### Header wajib

```http
Authorization: Bearer eyJhbGciOi...
Accept: application/json
X-Client-Version: 1.0.0
```

### Skema keamanan (ringkas)

| Properti | Nilai |
| --- | --- |
| Tipe | HTTP Bearer (JWT) |
| Masa berlaku access token | 15 menit |
| Masa berlaku refresh token | 30 hari |
| Scope | `tpp.read profil.read` |

---

## 4. Konvensi Umum

### 4.1 Format respons sukses

```json
{
  "data": { },
  "meta": {
    "sinkron": "2026-12-12T08:12:00+08:00",
    "sumber": ["SIMGAJI", "SIMPEG"]
  }
}
```

### 4.2 Format error

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Token tidak valid atau kedaluwarsa.",
    "details": null
  }
}
```

### 4.3 Konvensi tipe data

| Tipe | Konvensi |
| --- | --- |
| Uang (nominal) | Integer rupiah penuh, **tanpa** titik/desimal. Contoh: `8642500` |
| Persentase | Desimal 1 tempat, Contoh: `89.5` |
| Periode | `YYYY-MM`. Contoh: `2026-12` |
| Tanggal | ISO 8601 `YYYY-MM-DD`. Contoh: `2026-12-05` |
| Waktu | ISO 8601 dengan zona `+08:00`. Contoh: `2026-12-12T08:12:00+08:00` |
| Status penyaluran | `disalurkan` \| `diproses` \| `belum` |
| Kategori potongan | `disiplin_kinerja` \| `wajib_pihak_ketiga` |

### 4.4 Paginasi

Digunakan pada endpoint daftar (riwayat, notifikasi).

Query: `page` (default `1`), `per_page` (default `12`, maks `50`).

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "per_page": 12,
    "total": 12,
    "total_pages": 1
  }
}
```

---

## 5. Daftar Endpoint

| # | Method | Path | Deskripsi | Halaman terkait |
| --- | --- | --- | --- | --- |
| 1 | GET | `/health` | Status layanan | `index.html` |
| 2 | GET | `/app/info` | Versi, sumber data, hak akses | `profil.html` (dialog Tentang) |
| 3 | GET | `/auth/sso/login` | Mulai login SSO | `auth.html` |
| 4 | GET | `/auth/sso/callback` | Callback SSO | `auth.html` |
| 5 | POST | `/auth/pin/login` | Login NIP + PIN (fallback) | `auth.html` |
| 6 | POST | `/auth/refresh` | Perbarui access token | — |
| 7 | POST | `/auth/logout` | Akhiri sesi | `profil.html` |
| 8 | GET | `/profil` | Data kepegawaian pengguna | `profil.html` |
| 9 | GET | `/tpp/ringkasan` | Ringkasan periode berjalan | `beranda.html` |
| 10 | GET | `/tpp/riwayat` | Riwayat 12 bulan + ringkasan/tren | `riwayat.html` |
| 11 | GET | `/tpp/{periode}` | Rincian potongan per komponen | `rincian.html` |
| 12 | GET | `/tpp/{periode}/slip` | Data slip terstruktur | `slip.html` |
| 13 | GET | `/tpp/{periode}/slip/pdf` | Unduh slip PDF | `slip.html` |
| 14 | GET | `/notifikasi` | Daftar notifikasi | `beranda.html` |
| 15 | POST | `/notifikasi/{id}/baca` | Tandai notifikasi dibaca | `beranda.html` |
| 16 | GET | `/bantuan/kontak` | Kontak kepegawaian | `bantuan.html` |
| 17 | GET | `/bantuan/faq` | Daftar FAQ & istilah | `bantuan.html` |

---

## 6. Detail Endpoint

### 6.1 Sistem

#### `GET /health`

Dipakai saat splash screen untuk memastikan layanan siap.

**Respons `200`**
```json
{
  "data": {
    "status": "ok",
    "versi": "1.0.0",
    "waktu": "2026-12-12T08:12:00+08:00"
  }
}
```

---

#### `GET /app/info`

Informasi aplikasi untuk halaman Profil → Tentang.

**Respons `200`**
```json
{
  "data": {
    "nama": "e-TPP",
    "versi": "1.0.0",
    "deskripsi": "Asisten pengecekan rincian TPP untuk ASN.",
    "sumberData": ["SIMGAJI", "SIMPEG"],
    "hakAkses": "read-only",
    "sinkronTerakhir": "2026-12-12T08:12:00+08:00"
  }
}
```

---

### 6.2 Autentikasi

#### `GET /auth/sso/login`

Mengalihkan pengguna ke halaman SSO Kabupaten Gorontalo.

| Query | Wajib | Deskripsi |
| --- | --- | --- |
| `redirect_uri` | ya | URL callback aplikasi |
| `state` | ya | Nilai anti-CSRF |

**Respons `302`** → `Location: https://sso.gorontalokab.go.id/oauth/authorize?...`

---

#### `GET /auth/sso/callback`

Menukar `code` dari SSO menjadi token.

| Query | Wajib | Deskripsi |
| --- | --- | --- |
| `code` | ya | Authorization code |
| `state` | ya | Harus sama dengan yang dikirim |

**Respons `200`**
```json
{
  "data": {
    "accessToken": "eyJhbGciOi...",
    "refreshToken": "def50200...",
    "tokenType": "Bearer",
    "expiresIn": 900,
    "pegawai": {
      "id": "pgw_001",
      "nip": "199203152010012002",
      "nama": "Rani Anggraini, S.Kom."
    }
  }
}
```

---

#### `POST /auth/pin/login`

Fallback login dengan NIP + PIN.

**Request**
```json
{
  "nip": "199203152010012002",
  "pin": "123456"
}
```

**Respons `200`** — sama dengan callback SSO.

**Error**
| Status | Code | Kondisi |
| --- | --- | --- |
| 401 | `INVALID_CREDENTIALS` | NIP/PIN salah |
| 423 | `ACCOUNT_LOCKED` | Percobaan berlebih |
| 403 | `ACCOUNT_INACTIVE` | Status pegawai tidak aktif |

---

#### `POST /auth/refresh`

**Request**
```json
{ "refreshToken": "def50200..." }
```

**Respons `200`**
```json
{
  "data": {
    "accessToken": "eyJhbGciOi...",
    "expiresIn": 900
  }
}
```

---

#### `POST /auth/logout`

Mencabut refresh token aktif.

**Request**
```json
{ "refreshToken": "def50200..." }
```

**Respons `204`** — tanpa body.

---

### 6.3 Profil

#### `GET /profil`

Data kepegawaian pengguna untuk halaman Profil.

**Respons `200`**
```json
{
  "data": {
    "id": "pgw_001",
    "nama": "Rani Anggraini, S.Kom.",
    "inisial": "RA",
    "nip": "19920315 201001 2 002",
    "jabatan": "Analis Kepegawaian Ahli Muda",
    "unitKerja": "Dinas Pendidikan",
    "instansi": "Pemerintah Kota Bandung",
    "statusPegawai": "PNS aktif",
    "golongan": "III/c",
    "atribut": {
      "statusAktif": true,
      "warna": "ok"
    }
  },
  "meta": {
    "sinkron": "2026-12-12T08:12:00+08:00",
    "sumber": ["SIMPEG"]
  }
}
```

**Error**
| Status | Code | Kondisi |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | Token tidak valid |
| 404 | `PROFILE_NOT_FOUND` | Data pegawai tidak ditemukan di SIMPEG |

---

### 6.4 Beranda — Ringkasan Periode

#### `GET /tpp/ringkasan`

Ringkasan periode berjalan (default periode aktif). Dipakai di `beranda.html`.

| Query | Wajib | Deskripsi |
| --- | --- | --- |
| `periode` | tidak | `YYYY-MM`. Default: periode berjalan |

**Respons `200`**
```json
{
  "data": {
    "periode": "2026-12",
    "label": "Desember 2026",
    "status": "disalurkan",
    "tanggalSalur": "2026-12-05",
    "tppBersih": 8642500,
    "paguMaksimal": 9655000,
    "totalPotongan": 1012500,
    "perubahanPersen": -5.3,
    "perubahanLabel": "−5,3% dari November",
    "komposisi": {
      "diterimaPersen": 89.5,
      "disiplinKinerjaPersen": 6.2,
      "wajibPersen": 4.3
    },
    "ringkasanPotongan": [
      {
        "kode": "TERLAMBAT_PRESENSI",
        "label": "Terlambat presensi",
        "detail": "2 hari · 3 & 17 Nov",
        "nominal": 300000,
        "kategori": "disiplin_kinerja"
      },
      {
        "kode": "CAPAIAN_SKP",
        "label": "Capaian SKP 92%",
        "detail": "Di bawah target 100%",
        "nominal": 180000,
        "kategori": "disiplin_kinerja"
      },
      {
        "kode": "PPH21",
        "label": "PPh 21",
        "detail": "Tarif efektif 3,4%",
        "nominal": 312500,
        "kategori": "wajib_pihak_ketiga"
      }
    ],
    "catatan": "Termasuk pulang cepat & koperasi"
  },
  "meta": {
    "sinkron": "2026-12-12T08:12:00+08:00",
    "sumber": ["SIMGAJI", "SIMPEG"]
  }
}
```

**Error**
| Status | Code | Kondisi |
| --- | --- | --- |
| 404 | `PERIODE_NOT_FOUND` | Tidak ada data TPP pada periode |
| 403 | `DATA_NOT_OWNED` | Periode milik pegawai lain |

---

### 6.5 Riwayat

#### `GET /tpp/riwayat`

Riwayat TPP beberapa periode + ringkasan total/rata-rata + tren, beserta filter jenis periode. Dipakai di `riwayat.html`.

| Query | Wajib | Deskripsi |
| --- | --- | --- |
| `tahun` | tidak | Default: tahun berjalan (mis. `2026`) |
| `filter` | tidak | `all` \| `deduction` \| `none` (default `all`) |
| `page` | tidak | Untuk daftar periode |
| `per_page` | tidak | Default `12`, maks `50` |

**Respons `200`**
```json
{
  "data": {
    "ringkasan": {
      "tahun": 2026,
      "totalDiterima": 106572500,
      "rataRataBulanan": 8881041
    },
    "tren": [
      { "periode": "2026-01", "label": "Jan", "tppBersih": 8950000 },
      { "periode": "2026-02", "label": "Feb", "tppBersih": 9180000 },
      { "periode": "2026-03", "label": "Mar", "tppBersih": 8720000 },
      { "periode": "2026-04", "label": "Apr", "tppBersih": 8430000 },
      { "periode": "2026-05", "label": "Mei", "tppBersih": 9010000 },
      { "periode": "2026-06", "label": "Jun", "tppBersih": 8840000 },
      { "periode": "2026-07", "label": "Jul", "tppBersih": 9120000 },
      { "periode": "2026-08", "label": "Agu", "tppBersih": 8620000 },
      { "periode": "2026-09", "label": "Sep", "tppBersih": 8910000 },
      { "periode": "2026-10", "label": "Okt", "tppBersih": 9020000 },
      { "periode": "2026-11", "label": "Nov", "tppBersih": 9130000 },
      { "periode": "2026-12", "label": "Des", "tppBersih": 8642500 }
    ],
    "tertinggi": { "periode": "2026-11", "label": "November", "tppBersih": 9130000 },
    "terendah": { "periode": "2026-04", "label": "April", "tppBersih": 8430000 },
    "periode": [
      {
        "periode": "2026-12",
        "label": "Desember 2026",
        "singkatan": "DES",
        "tppBersih": 8642500,
        "totalPotongan": 1012500,
        "adaPotongan": true,
        "status": "disalurkan"
      },
      {
        "periode": "2026-11",
        "label": "November 2026",
        "singkatan": "NOV",
        "tppBersih": 9130000,
        "totalPotongan": 525000,
        "adaPotongan": true,
        "status": "disalurkan"
      }
    ]
  },
  "meta": {
    "page": 1,
    "per_page": 12,
    "total": 12,
    "total_pages": 1,
    "sinkron": "2026-12-12T08:12:00+08:00",
    "sumber": ["SIMGAJI"]
  }
}
```

**Aturan filter**
- `all` → semua periode.
- `deduction` → `adaPotongan = true`.
- `none` → `adaPotongan = false` (kosong jika semua periode ada potongan).

---

### 6.6 Rincian

#### `GET /tpp/{periode}`

Rincian lengkap potongan per komponen, termasuk penyebab dan dasar regulasi. Dipakai di `rincian.html` (setiap baris dapat dibuka/ditutup).

| Path/Query | Wajib | Deskripsi |
| --- | --- | --- |
| `periode` | ya | `YYYY-MM` |
| `kategori` | tidak | Filter: `disiplin_kinerja` \| `wajib_pihak_ketiga` |

**Respons `200`**
```json
{
  "data": {
    "periode": "2026-12",
    "label": "Desember 2026",
    "status": "disalurkan",
    "tanggalSalur": "2026-12-05",
    "tppBersih": 8642500,
    "paguMaksimal": 9655000,
    "totalPotongan": 1012500,
    "komposisi": {
      "diterimaPersen": 89.5,
      "disiplinKinerjaPersen": 6.2,
      "wajibPersen": 4.3
    },
    "kategori": [
      {
        "kode": "disiplin_kinerja",
        "label": "Pengurangan disiplin & kinerja",
        "subtotal": 600000,
        "jumlahKomponen": 3,
        "komponen": [
          {
            "kode": "TERLAMBAT_PRESENSI",
            "label": "Terlambat presensi",
            "ringkasan": "2 hari · 3 & 17 Nov",
            "nominal": 300000,
            "rincian": "Tercatat dua kali: 3 November (12 menit) dan 17 November (8 menit). Potongan Rp 150.000 per kejadian.",
            "dasarRegulasi": "Ketentuan TPP instansi · Pasal 12 ayat (2)",
            "meta": {
              "jumlahHari": 2,
              "tanggal": ["2026-11-03", "2026-11-17"]
            }
          },
          {
            "kode": "PULANG_CEPAT",
            "label": "Pulang cepat",
            "ringkasan": "1 hari · 21 Nov",
            "nominal": 120000,
            "rincian": "Satu kejadian pada 21 November 2026. Potongan Rp 120.000 sesuai ketentuan kehadiran.",
            "dasarRegulasi": "Ketentuan TPP instansi · Pasal 12 ayat (3)",
            "meta": { "jumlahHari": 1, "tanggal": ["2026-11-21"] }
          },
          {
            "kode": "CAPAIAN_SKP",
            "label": "Capaian SKP",
            "ringkasan": "92% dari target",
            "nominal": 180000,
            "rincian": "Capaian SKP 92% dari target 100%. Selisih 8 poin dikonversi Rp 22.500 per poin pada komponen kinerja.",
            "dasarRegulasi": "Penilaian kinerja BKN · komponen SKP",
            "meta": { "capaianPersen": 92, "targetPersen": 100 }
          }
        ]
      },
      {
        "kode": "wajib_pihak_ketiga",
        "label": "Potongan wajib & pihak ketiga",
        "subtotal": 412500,
        "jumlahKomponen": 2,
        "komponen": [
          {
            "kode": "PPH21",
            "label": "PPh 21",
            "ringkasan": "Tarif efektif 3,4%",
            "nominal": 312500,
            "rincian": "Dipotong otomatis dari TPP sesuai tarif efektif PPh 21 untuk pegawai tetap dengan penghasilan teratur.",
            "dasarRegulasi": "PMK 168/PMK.03/2023 · PPh 21",
            "meta": { "tarifPersen": 3.4 }
          },
          {
            "kode": "IURAN_KOPERASI",
            "label": "Iuran koperasi",
            "ringkasan": "Anggota Koperasi Sejahtera",
            "nominal": 100000,
            "rincian": "Iuran wajib anggota, disetorkan ke koperasi setiap bulan. Besaran mengikuti keputusan anggota.",
            "dasarRegulasi": "Anggaran Dasar Koperasi · Pasal 8",
            "meta": { "namaKoperasi": "Koperasi Sejahtera" }
          }
        ]
      }
    ]
  },
  "meta": {
    "sinkron": "2026-12-12T08:12:00+08:00",
    "sumber": ["SIMGAJI", "SIMPEG"]
  }
}
```

**Error**
| Status | Code | Kondisi |
| --- | --- | --- |
| 404 | `PERIODE_NOT_FOUND` | Periode tidak tersedia |
| 403 | `DATA_NOT_OWNED` | Data milik pegawai lain |

---

### 6.7 Slip

#### `GET /tpp/{periode}/slip`

Data slip terstruktur (dasar pembuatan PDF). Dipakai di `slip.html`.

**Respons `200`**
```json
{
  "data": {
    "instansi": {
      "pemerintah": "Pemerintah Kota Bandung",
      "unit": "Dinas Pendidikan"
    },
    "pegawai": {
      "nama": "Rani Anggraini, S.Kom.",
      "nip": "19920315 201001 2 002",
      "jabatan": "Analis Kepegawaian Ahli Muda",
      "unitKerja": "Dinas Pendidikan"
    },
    "periode": "2026-12",
    "label": "Desember 2026",
    "paguMaksimal": 9655000,
    "kategori": [
      {
        "kode": "disiplin_kinerja",
        "label": "A · Pengurangan Disiplin & Kinerja",
        "subtotal": 600000,
        "komponen": [
          { "label": "Terlambat presensi · 2 hari (3 & 17 Nov)", "nominal": 300000 },
          { "label": "Pulang cepat · 1 hari (21 Nov)", "nominal": 120000 },
          { "label": "Capaian SKP · 92% dari target", "nominal": 180000 }
        ]
      },
      {
        "kode": "wajib_pihak_ketiga",
        "label": "B · Potongan Wajib & Pihak Ketiga",
        "subtotal": 412500,
        "komponen": [
          { "label": "PPh 21 · tarif efektif 3,4%", "nominal": 312500 },
          { "label": "Iuran koperasi", "nominal": 100000 }
        ]
      }
    ],
    "tppBersih": 8642500,
    "tanggalTransfer": "2026-12-05",
    "kodeVerifikasi": "ETPP-1226-RA-8642500",
    "penandatangan": {
      "bendaharaPengeluaran": null,
      "penerima": "Rani Anggraini"
    },
    "catatan": "Dokumen bersifat informasi. Dokumen pembayaran resmi diterbitkan oleh bendahara pengeluaran."
  },
  "meta": {
    "sinkron": "2026-12-12T08:12:00+08:00",
    "sumber": ["SIMGAJI", "SIMPEG"]
  }
}
```

---

#### `GET /tpp/{periode}/slip/pdf`

Mengunduh slip resmi format PDF.

| Path | Wajib | Deskripsi |
| --- | --- | --- |
| `periode` | ya | `YYYY-MM` |

**Respons `200`**
```http
Content-Type: application/pdf
Content-Disposition: attachment; filename="slip-tpp-2026-12.pdf"
```

**Body**: biner PDF.

**Error**
| Status | Code | Kondisi |
| --- | --- | --- |
| 404 | `SLIP_NOT_AVAILABLE` | Slip belum tersedia |
| 409 | `SLIP_NOT_FINAL` | Status belum `disalurkan` |

---

### 6.8 Notifikasi

#### `GET /notifikasi`

Daftar notifikasi untuk kotak masuk di `beranda.html`.

| Query | Wajib | Deskripsi |
| --- | --- | --- |
| `page` | tidak | Default `1` |
| `per_page` | tidak | Default `20` |
| `belumDibaca` | tidak | `true` untuk filter belum dibaca |

**Respons `200`**
```json
{
  "data": [
    {
      "id": "ntf_001",
      "tipe": "success",
      "ikon": "circle-check",
      "judul": "TPP Desember telah disalurkan",
      "isi": "Rp 8.642.500 masuk ke rekening Anda pada 5 Desember.",
      "tanggal": "2026-12-05",
      "dibaca": false,
      "tautan": "riwayat.html"
    },
    {
      "id": "ntf_002",
      "tipe": "info",
      "ikon": "refresh-cw",
      "judul": "Rincian November diperbarui",
      "isi": "Data potongan dari SIMGAJI sudah sinkron.",
      "tanggal": "2026-11-28",
      "dibaca": false,
      "tautan": null
    },
    {
      "id": "ntf_003",
      "tipe": "warning",
      "ikon": "clock",
      "judul": "2 keterlambatan tercatat",
      "isi": "3 dan 17 November memengaruhi potongan TPP Anda.",
      "tanggal": "2026-11-18",
      "dibaca": true,
      "tautan": "rincian.html"
    }
  ],
  "meta": {
    "page": 1,
    "per_page": 20,
    "total": 3,
    "total_pages": 1,
    "belumDibaca": 2
  }
}
```

Nilai `tipe`: `success` \| `info` \| `warning`.

---

#### `POST /notifikasi/{id}/baca`

Menandai satu notifikasi sebagai dibaca (satu-satunya operasi tulis pada data pengguna, bukan data TPP).

**Respons `200`**
```json
{ "data": { "id": "ntf_001", "dibaca": true } }
```

**Error**
| Status | Code | Kondisi |
| --- | --- | --- |
| 404 | `NOTIFICATION_NOT_FOUND` | ID tidak ditemukan |

---

### 6.9 Bantuan

#### `GET /bantuan/kontak`

Kontak resmi kepegawaian untuk alur pengaduan (`bantuan.html`).

**Respons `200`**
```json
{
  "data": {
    "bagian": "Bagian Kepegawaian",
    "unit": "Dinas Pendidikan · Kota Bandung",
    "email": "kepegawaian@etpp.example",
    "jamLayanan": "Senin–Jumat, 08.00–15.00 WIB",
    "lokasi": "Kantor Dinas, lantai 2"
  }
}
```

---

#### `GET /bantuan/faq`

Daftar FAQ dan istilah yang ditampilkan di halaman bantuan.

**Respons `200`**
```json
{
  "data": {
    "faq": [
      {
        "id": "faq_001",
        "pertanyaan": "Mengapa TPP saya berkurang?",
        "jawaban": "Ada tiga kelompok potongan: disiplin dan kinerja (keterlambatan, pulang cepat, capaian SKP), potongan wajib (PPh 21), serta pihak ketiga (iuran koperasi). Rincian per komponen ada di halaman rincian."
      },
      {
        "id": "faq_002",
        "pertanyaan": "Berapa lama data diperbarui?",
        "jawaban": "Setelah verifikasi kepegawaian dan proses penggajian selesai. Waktu sinkron terakhir tertera di beranda dan halaman rincian."
      },
      {
        "id": "faq_003",
        "pertanyaan": "Apakah slip bisa diunduh?",
        "jawaban": "Bisa. Buka slip dari halaman rincian atau beranda, lalu pilih “Simpan sebagai PDF” pada dialog cetak perangkat."
      },
      {
        "id": "faq_004",
        "pertanyaan": "Kenapa data tidak bisa diubah di sini?",
        "jawaban": "e-TPP read-only. Perubahan nominal, presensi, atau status kepegawaian hanya dapat dilakukan lewat SIMGAJI/SIMPEG oleh operator berwenang."
      },
      {
        "id": "faq_005",
        "pertanyaan": "Bagaimana jika PIN saya lupa?",
        "jawaban": "Hubungi Bagian Kepegawaian untuk verifikasi identitas dan penetapan ulang PIN. Siapkan NIP dan kartu identitas."
      }
    ],
    "istilah": [
      { "istilah": "Pagu Maksimal", "definisi": "Batas tertinggi TPP sebelum dikurangi potongan." },
      { "istilah": "Pengurangan Disiplin/Kinerja", "definisi": "Potongan karena kehadiran dan capaian SKP." },
      { "istilah": "Potongan Wajib/Pihak Ketiga", "definisi": "PPh 21, iuran koperasi, dan potongan sah lainnya." },
      { "istilah": "TPP Bersih", "definisi": "Nominal yang diterima setelah seluruh potongan." }
    ]
  }
}
```

---

## 7. Data Model

### `Pegawai`
| Field | Tipe | Keterangan |
| --- | --- | --- |
| `id` | string | ID internal |
| `nama` | string | Nama lengkap + gelar |
| `inisial` | string | 2 huruf untuk avatar |
| `nip` | string | NIP terformat |
| `jabatan` | string | Jabatan fungsional/struktural |
| `unitKerja` | string | Unit kerja |
| `instansi` | string | Pemerintah daerah |
| `statusPegawai` | string | Mis. `PNS aktif` |
| `golongan` | string | Mis. `III/c` |

### `PeriodeTPP`
| Field | Tipe | Keterangan |
| --- | --- | --- |
| `periode` | string | `YYYY-MM` |
| `label` | string | Mis. `Desember 2026` |
| `singkatan` | string | 3 huruf, mis. `DES` |
| `status` | enum | `disalurkan` \| `diproses` \| `belum` |
| `tanggalSalur` | date | Tanggal penyaluran |
| `paguMaksimal` | integer | Rupiah |
| `totalPotongan` | integer | Rupiah |
| `tppBersih` | integer | Rupiah |

### `KomponenPotongan`
| Field | Tipe | Keterangan |
| --- | --- | --- |
| `kode` | string | Kode unik komponen |
| `label` | string | Nama tampilan |
| `ringkasan` | string | Ringkasan singkat |
| `nominal` | integer | Rupiah |
| `rincian` | string | Penjelasan lengkap |
| `dasarRegulasi` | string | Dasar hukum/aturan |
| `meta` | object | Data tambahan (tanggal, persen, dsb.) |
| `kategori` | enum | `disiplin_kinerja` \| `wajib_pihak_ketiga` |

### `Komposisi`
| Field | Tipe |
| --- | --- |
| `diterimaPersen` | number |
| `disiplinKinerjaPersen` | number |
| `wajibPersen` | number |

### `MetaSinkron`
| Field | Tipe | Keterangan |
| --- | --- | --- |
| `sinkron` | datetime | Waktu sinkron terakhir |
| `sumber` | string[] | `["SIMGAJI","SIMPEG"]` |

---

## 8. Kode Error

| HTTP | Code | Deskripsi |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Parameter tidak valid |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 401 | `INVALID_CREDENTIALS` | NIP/PIN salah |
| 403 | `FORBIDDEN` | Tidak berhak mengakses sumber daya |
| 403 | `DATA_NOT_OWNED` | Mengakses data pegawai lain |
| 403 | `ACCOUNT_INACTIVE` | Status pegawai tidak aktif |
| 404 | `PERIODE_NOT_FOUND` | Periode tidak ditemukan |
| 404 | `SLIP_NOT_AVAILABLE` | Slip belum tersedia |
| 404 | `PROFILE_NOT_FOUND` | Profil tidak ditemukan di SIMPEG |
| 404 | `NOTIFICATION_NOT_FOUND` | Notifikasi tidak ditemukan |
| 409 | `SLIP_NOT_FINAL` | Slip belum final |
| 423 | `ACCOUNT_LOCKED` | Akun terkunci sementara |
| 429 | `RATE_LIMITED` | Melebihi batas permintaan |
| 500 | `INTERNAL_ERROR` | Kesalahan server |
| 503 | `SOURCE_UNAVAILABLE` | SIMGAJI/SIMPEG tidak dapat diakses |

---

## 9. Catatan Integrasi & Non-Fungsional

- **Sinkronisasi**: data ditarik dari SIMGAJI (nominal & potongan) dan SIMPEG (data kepegawaian). Nilai `meta.sinkron` wajib ditampilkan pada UI (beranda, rincian, slip).
- **Konsistensi**: `tppBersih = paguMaksimal − totalPotongan` harus selalu terpenuhi pada setiap respons.
- **Read-only**: tidak tersedia endpoint perubahan nominal, presensi, status kepegawaian, atau pengajuan banding. Ketidaksesuaian diarahkan ke `GET /bantuan/kontak`.
- **Rate limit**: 60 permintaan/menit per token; header `X-RateLimit-Remaining` pada setiap respons.
- **Caching**: `GET /app/info`, `/bantuan/faq`, `/bantuan/kontak` → `Cache-Control: public, max-age=3600`. Data TPP → `Cache-Control: private, no-store`.
- **Idempotensi**: `POST /notifikasi/{id}/baca` dan `POST /auth/logout` idempoten.
- **Keamanan**: HTTPS wajib; token tidak boleh disimpan di log; PIN di-hash di server dan tidak pernah dikembalikan.

---

## 10. Pemetaan Halaman → Endpoint

| Halaman | Endpoint utama |
| --- | --- |
| `index.html` (splash) | `GET /health` |
| `auth.html` | `GET /auth/sso/login`, `GET /auth/sso/callback`, `POST /auth/pin/login` |
| `beranda.html` | `GET /tpp/ringkasan`, `GET /notifikasi` |
| `riwayat.html` | `GET /tpp/riwayat` |
| `rincian.html` | `GET /tpp/{periode}` |
| `slip.html` | `GET /tpp/{periode}/slip`, `GET /tpp/{periode}/slip/pdf` |
| `profil.html` | `GET /profil`, `GET /app/info`, `POST /auth/logout` |
| `bantuan.html` | `GET /bantuan/kontak`, `GET /bantuan/faq` |
