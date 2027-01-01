# Spesifikasi API — Fitur Tugas Tambahan

**Fitur:** Alur Disposisi, Penugasan Tim & Pelaporan Tugas Tambahan  
**Sistem:** e-Kinerja Terpadu (e-TPP) — OPD Dinas Pendidikan  
**Versi API:** `1.0.0`  
**Dokumen acuan:** `prd_singkat_fitur_tugas_tambahan.md`, UI `src/views/TugasTambahanView.vue`, `src/views/TugasTambahanDetailView.vue`, `src/components/tugas-tambahan/*`, serta model data `src/data/tugasTambahan.js` dan `src/data/eselon.js`.  
**Implementasi UI:** sudah tersedia (Pinia store dan komponen tugas tambahan). Dokumen ini mendefinisikan kontrak API backend/mock yang mengikuti field dan aksi pada UI tersebut.

---

## 1. Ringkasan Endpoint

| # | Method | Path | Auth | Peran | Deskripsi |
| --- | --- | --- | --- | --- | --- |
| 1 | `GET` | `/tugas-tambahan` | Bearer JWT | Semua (terfilter peran) | Daftar tugas tambahan sesuai peran pengguna |
| 2 | `GET` | `/tugas-tambahan/{id}` | Bearer JWT | Semua (terfilter akses) | Detail tugas, disposisi, tim pelaksana, laporan, dan pemotongan TPP |
| 3 | `POST` | `/tugas-tambahan/{id}/disposisi` | Bearer JWT | Kepala Dinas (Eselon II) | Menerima & meneruskan disposisi ke Sekretaris dan/atau Kabid |
| 4 | `GET` | `/pegawai` | Bearer JWT | Kabid | Pencarian referensi pegawai untuk pemilihan pelaksana |
| 5 | `PUT` | `/tugas-tambahan/{id}/pelaksana` | Bearer JWT | Kabid | Menetapkan / memperbarui tim pelaksana |
| 6 | `POST` | `/tugas-tambahan/{id}/laporan` | Bearer JWT | Pelaksana terdaftar | Mengirim laporan akhir + upload bukti evidence |
| 7 | `DELETE` | `/tugas-tambahan/{id}/laporan` | Bearer JWT | Pelaksana terdaftar | Membatalkan laporan untuk revisi |
| 8 | `GET` | `/tugas-tambahan/{id}/evidence/{evidenceId}` | Bearer JWT | Pengakses detail | Mengunduh / menampilkan bukti evidence |
| 9 | `GET` | `/tugas-tambahan/{id}/lampiran` | Bearer JWT | Pengakses detail | Mengunduh lampiran pendukung dari admin |

> Pembuatan tugas oleh admin (di luar alur PRD/UI) tidak dicakup endpoint di atas. Tugas tambahan diasumsikan berasal dari data yang sudah dibuat admin/backoffice.

---

## 2. Informasi Umum

| Item | Keterangan |
| --- | --- |
| Base URL produksi | `https://api.etpp.gorontalokab.go.id/v1` |
| Base URL staging | `https://stpp-stg.artva.my.id/v1` |
| Base URL lokal (mock) | `http://localhost:3001` |
| Format | JSON `application/json; charset=utf-8`, kecuali upload laporan `multipart/form-data` |
| Autentikasi | `Authorization: Bearer <access_token>` dari SSO / sesi e-TPP |
| Format waktu | ISO 8601 dengan zona `+08:00` (WITA) |
| Format tanggal | `YYYY-MM-DD` |
| Format ID | String, contoh `tt_001`, `pgw_001`, `ev_01J...` |
| Cache | Semua endpoint tugas tambahan `Cache-Control: private, no-store` |
| Rate limit | Mengikuti kebijakan umum e-TPP: 60 permintaan/menit per token (`429 RATE_LIMITED`) |

Header standar:

```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
Accept: application/json
```

Untuk upload:

```http
Content-Type: multipart/form-data; boundary=----WebKitFormBoundary...
```

### 2.1 Format Respons Sukses

```json
{
  "data": {},
  "meta": {
    "requestId": "req_mxqvyxdg"
  }
}
```

Respons daftar menambahkan meta paginasi pada `meta`.

### 2.2 Format Respons Error

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Pilih minimal 1 penerima disposisi.",
    "details": null
  }
}
```

Untuk validasi yang memiliki banyak kesalahan, `details` berupa array:

```json
{
  "error": {
    "code": "EVIDENCE_INVALID",
    "message": "Satu atau lebih bukti evidence tidak valid.",
    "details": [
      {
        "field": "evidence[0]",
        "file": "foto.png",
        "code": "FILE_TOO_LARGE",
        "message": "Ukuran file melebihi 5 MB (6,4 MB)."
      }
    ]
  }
}
```

---

## 3. Peran, Eselon & Otorisasi

Pemetaan mengikuti `src/data/eselon.js` dan ID eselon pegawai (`idEselon`, `id_eselon`, `eselonId`, atau `kodeEselon`) yang dikembalikan `/login/info` atau `/profil`.

| Peran API | Eselon / kode | Kemampuan pada fitur |
| --- | --- | --- |
| `kadis` | `21` (II.a), `22` (II.b) | Melihat tugas masuk OPD, melakukan disposisi ke `sekretaris` / `kabid`, melihat detail |
| `kabid` | `31` (III.a / III.b) | Melihat tugas yang sudah didisposisikan, mencari pegawai, menetapkan tim pelaksana bila disposisi mencakup `kabid` |
| `pelaksana` | `41` (IV), `98` (JF), `99` (Pelaksana) | Melihat tugas yang ditugaskan kepadanya, mengirim laporan + evidence, membatalkan laporan untuk revisi |

**Aturan penting:**

1. Peran ditentukan **di server** dari token dan data pegawai, bukan dari input klien. Field preview eselon di UI hanya alat pratinjau tampilan.
2. ``disposisi.penerima`` menggunakan kunci tetap `"sekretaris"` dan/atau `"kabid"`; UI menampilkan label yang sesuai bidang tugas.
3. Panel penugasan Kabid **hanya aktif** jika `disposisi.diterimaKadis === true` **dan** `disposisi.penerima` memuat `"kabid"`. Jika hanya `"sekretaris"`, panel Kabid tetap terkunci (panel UI menampilkan status terkunci).
4. Pelaksana hanya dapat mengirim atau membatalkan laporan jika `id` pegawai ada di `daftarPelaksana`.
5. Visibilitas daftar & detail:
   - **Kadis:** tugas pada OPD/bidang yang menjadi kewenangannya.
   - **Kabid:** tugas yang sudah `disposisi.diterimaKadis === true` pada bidang terkait (termasuk yang belum mencantumkan `kabid` agar UI dapat menampilkan status terkunci); aksi penugasan tetap ditolak `403` bila tidak berhak.
   - **Pelaksana:** tugas yang `daftarPelaksana`-nya memuat pegawai tersebut.
6. Detail tugas yang tidak dapat diakses mengembalikan `403 FORBIDDEN`; tugas yang tidak ada mengembalikan `404 TUGAS_NOT_FOUND`.

---

## 4. Model Data

### 4.1 `TugasTambahanRingkas`

Field yang dipakai pada daftar, ringkasan, dan payload real-time UI.

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `id` | string | Ya | ID tugas, contoh `tt_001` |
| `kode` | string | Ya | Kode tampilan, contoh `TT-2026-001` |
| `judul` | string | Ya | Judul tugas |
| `ringkasan` | string | Ya | Ringkasan tugas untuk kartu daftar & ringkasan |
| `opd` | string | Ya | Nama OPD, contoh `Dinas Pendidikan` |
| `bidang` | string | Ya | Bidang penanggung jawab |
| `prioritas` | enum | Ya | `tinggi` \| `sedang` \| `rendah` |
| `tanggalMulai` | date | Ya | `YYYY-MM-DD` |
| `tenggatWaktu` | date-time | Ya | Batas waktu penyelesaian |
| `status` | enum | Ya | Pada baca: `belum_selesai` \| `terlambat` \| `selesai`. `terlambat` adalah nilai turunan (tersimpan tetap `belum_selesai` bila melewati `tenggatWaktu`). Pada perubahan status secara persisten hanya `belum_selesai` / `selesai`. |
| `disposisi` | `Disposisi` | Ya | Status disposisi Kadis |
| `jumlahPelaksana` | integer | Ya | Selalu sama dengan `daftarPelaksana.length` |
| `daftarPelaksana` | `PelaksanaItem[]` | Ya | Minimal berisi `{ id, nama }`; implementasi UI memakai field tambahan |
| `laporan` | `Laporan \| null` | Ya | `null` bila belum ada laporan |
| `peranSaya` | string \| null | Tidak | Jabatan pengguna saat ini bila terdaftar sebagai pelaksana |

### 4.2 `TugasTambahanDetail`

Meng-extend `TugasTambahanRingkas` untuk `GET /tugas-tambahan/{id}`.

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `deskripsi` | string | Ya | Uraian lengkap tugas (boleh sama dengan `ringkasan`) |
| `disposisi.catatan` | string | Ya | Catatan instruksi Kadis (alias lama: `catatanDisposisi`) |
| `catatanDisposisi` | string \| null | Tidak | Alias kompatibilitas UI detail = `disposisi.catatan` |
| `lampiran` | object \| null | Tidak | `{ nama, ukuran, url }` berkas pendukung dari admin |
| `kaban` | `Pejabat` | Tidak | Data Kepala Dinas/Kaban untuk tampilan pemotongan |
| `sekretaris` | `Pejabat` | Tidak | Data Sekretaris |
| `kabid` | `Pejabat` | Tidak | Data Kepala Bidang |
| `pelaksana` | `PelaksanaItem[]` | Tidak | Alias kompatibilitas UI detail untuk `daftarPelaksana` (menyertakan `persentase` dan `saya`) |
| `statusPemotongan` | enum | Ya | `bersyarat` (belum selesai) \| `berlaku` (terlambat) \| `tidak_berlaku` (selesai) |
| `pemotongan` | `PemotonganItem[]` | Ya | Skema pemotongan TPP berjenjang |

### 4.3 `Disposisi`

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `diterimaKadis` | boolean | Ya | Default `false`; menjadi `true` setelah disposisi terkirim dan terkunci |
| `penerima` | string[] | Ya | Kunci penerima: `sekretaris`, `kabid`; default `[]`; minimal 1 saat dikirim |
| `catatan` | string | Ya | Catatan instruksi opsional, maksimal 500 karakter; default `""` |

### 4.4 `PelaksanaItem`

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `id` | string | Ya | ID pegawai, contoh `pgw_001` |
| `nama` | string | Ya | Nama lengkap |
| `nip` | string | Tidak* | NIP |
| `jabatan` | string | Tidak* | Jabatan |
| `eselonId` | integer | Tidak* | Kode eselon: `21`, `22`, `31`, `41`, `98`, `99` |
| `persentase` | number | Tidak | Referensi persentase TPP, contoh `5` |
| `status` | enum | Ya | `proses` \| `selesai` |
| `saya` | boolean | Tidak | `true` bila item adalah pengguna yang sedang login (dipakai UI detail) |

\* Wajib ditampilkan oleh server; UI daftar boleh mengabaikan field ini.

### 4.5 `Laporan`

`null` sebelum laporan dikirim.

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `catatan` | string | Ya | Ringkasan hasil pekerjaan; 1–1000 karakter |
| `waktuSelesai` | date-time | Ya | Waktu server saat laporan dikirim (WITA) |
| `evidence` | `Evidence[]` | Ya | Minimal 1 bukti evidence |
| `ringkasanHasil` | string | Ya* | Alias kompatibilitas UI detail = `catatan` |
| `tanggalSelesai` | date-time | Ya* | Alias kompatibilitas UI detail/beranda = `waktuSelesai` |
| `bukti` | `Evidence \| null` | Ya* | Alias kompatibilitas UI detail = `evidence[0]` atau `null` |
| `statusVerifikasi` | enum | Ya* | `menunggu` \| `disetujui` \| `ditolak` (default `menunggu`) |

\* Field alias dipertahankan agar `BerandaView.vue` dan `TugasTambahanDetailView.vue` yang sudah ada tetap terbaca.

### 4.6 `Evidence`

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `id` | string | Ya | ID bukti, contoh `ev_01J...` |
| `namaFile` | string | Ya | Nama file asli (sudah disanitasi) |
| `tipeFile` | string | Ya | MIME type, contoh `application/pdf` |
| `ukuran` | integer | Ya | Ukuran dalam byte |
| `url` | string | Ya | Path relatif terautentikasi, contoh `/tugas-tambahan/tt_003/evidence/ev_...` |

**Batasan file evidence (server wajib memvalidasi ulang):**

| Kategori | Format yang diizinkan | Ekstensi | MIME |
| --- | --- | --- | --- |
| Dokumen | PDF | `.pdf` | `application/pdf` |
| Dokumen | DOCX | `.docx` | `application/vnd.openxmlformats-officedocument.wordprocessingml.document` |
| Gambar | JPG / JPEG | `.jpg`, `.jpeg` | `image/jpeg` |
| Gambar | PNG | `.png` | `image/png` |
| Gambar | WEBP | `.webp` | `image/webp` |

- Ukuran maksimal **5 MB per file** (`5 * 1024 * 1024 = 5.242.880` byte).
- Validasi berdasarkan ekstensi **dan** MIME/content sniffing; file dengan ekstensi diizinkan tetapi isi berbeda ditolak.
- Minimal **1 file** dan boleh lebih dari satu file (multiple files).
- Nama file duplikat dalam satu laporan ditolak atau di-deduplikasi oleh server; UI sudah menolak duplikat nama+ukuran di sisi klien.

### 4.7 `PegawaiReferensi`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `id` | string | ID pegawai |
| `nama` | string | Nama lengkap + gelar |
| `nip` | string | NIP terformat |
| `jabatan` | string | Jabatan |
| `eselonId` | integer | Kode eselon (`21`, `22`, `31`, `41`, `98`, `99`) |
| `eselonLabel` | string | Label eselon, contoh `JF Penyetaraan / Khusus (98)` |
| `eselonShort` | string | Label pendek, contoh `JF 98` |

### 4.8 `Pejabat`, `PemotonganItem`, `Lampiran`

```json
{
  "kaban": {
    "nama": "Drs. Hasanudin Mappalewa, M.Si.",
    "nip": "19680512 199003 1 004",
    "jabatan": "Kepala Dinas Pendidikan",
    "persentase": 15
  }
}
```

`PemotonganItem` berisi skema berjenjang bila tugas tidak selesai hingga tenggat:

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `urutan` | integer | 1–4 |
| `jabatan` | string | `Kaban / Kadis`, `Sekretaris`, `Kabid`, `Pelaksana` |
| `nama` | string \| null | Nama pejabat (null untuk pelaksana yang diwakili `daftar`) |
| `nip` | string \| null | NIP pejabat |
| `persentase` | number | `15`, `10`, `10`, `5` sesuai urutan |
| `daftar` | array | Khusus pelaksana: `{ id, nama, nip, saya }[]` |

`Lampiran`: `{ "nama": "Surat Tugas ...pdf", "ukuran": "248 KB", "url": "/tugas-tambahan/tt_001/lampiran" }`. `ukuran` berupa string terformat untuk ditampilkan langsung oleh UI.

---

## 5. Aturan Transisi Status

```
[belum_selesai + belum disposisi]
        │ POST /disposisi (Kadis; penerima >= 1)
        ▼
[belum_selesai + disposisi terkunci]
        │ PUT /pelaksana (Kabid; hanya jika penerima memuat "kabid"; >= 1 pegawai)
        ▼
[belum_selesai + daftarPelaksana terisi]
        │ POST /laporan (Pelaksana terdaftar; catatan + >= 1 evidence valid)
        ▼
[selesai + laporan tersimpan]
        │ DELETE /laporan (Pelaksana terdaftar; untuk revisi)
        ▼
[belum_selesai + laporan null; semua pelaksana kembali "proses"]
```

| Aksi | Aktor | Prasyarat | Efek |
| --- | --- | --- | --- |
| Kirim disposisi | Kadis | `disposisi.diterimaKadis === false`; `penerima.length >= 1` | `diterimaKadis = true`, `penerima`, `catatan` tersimpan; langkah terkunci permanen (tidak ada endpoint disposisi ulang) |
| Tetapkan tim | Kabid | `diterimaKadis === true`; `penerima` memuat `kabid`; tugas belum `selesai`; `pelaksanaIds.length >= 1` | `daftarPelaksana` diganti; anggota lama yang tetap dipertahankan statusnya; anggota baru berstatus `proses`; `jumlahPelaksana` = panjang array |
| Kirim laporan | Pelaksana terdaftar | tugas belum `selesai`; `catatan` tidak kosong ≤ 1000; minimal 1 evidence valid | `status = selesai`; `laporan` terisi waktu server; seluruh `daftarPelaksana.status = selesai` |
| Batalkan laporan | Pelaksana terdaftar | `status === selesai` dan `laporan !== null` | `status = belum_selesai`; `laporan = null`; evidence aktif dihapus/diarsipkan; seluruh pelaksana kembali `proses` |

Nilai `status` baca menjadi `terlambat` secara otomatis jika `status` tersimpan masih `belum_selesai` dan waktu server melewati `tenggatWaktu`. Setelah laporan dikirim, status selalu `selesai` (tidak lagi `terlambat`).

---

## 6. Detail Endpoint

### 6.1 Daftar Tugas Tambahan

`GET /tugas-tambahan`

Mengembalikan tugas sesuai peran pengguna (lihat §3), diurutkan berdasarkan status (`belum_selesai`, `terlambat`, `selesai`) lalu `tenggatWaktu` terdekat.

**Autentikasi:** Bearer JWT

**Query Parameter:**

| Parameter | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `status` | enum | Tidak | `belum_selesai` \| `terlambat` \| `selesai` |
| `page` | integer | Tidak | Default `1`, minimal `1` |
| `per_page` | integer | Tidak | Default `20`, rentang `1–50` |

**Respons `200`:**

```json
{
  "data": [
    {
      "id": "tt_002",
      "kode": "TT-2026-002",
      "judul": "Pemutakhiran Data Kepegawaian Semester II",
      "ringkasan": "Memutakhirkan data kepegawaian seluruh ASN di lingkungan Dinas Pendidikan pada semester II, meliputi data golongan, jabatan, unit kerja, dan status kepegawaian.",
      "opd": "Dinas Pendidikan",
      "bidang": "Bidang Pembinaan Ketenagaan",
      "prioritas": "sedang",
      "tanggalMulai": "2026-12-10",
      "tenggatWaktu": "2027-01-08T16:00:00+08:00",
      "status": "belum_selesai",
      "disposisi": {
        "diterimaKadis": true,
        "penerima": ["sekretaris", "kabid"],
        "catatan": "Pastikan data yang diperbarui sudah diverifikasi dengan berkas fisik kepegawaian."
      },
      "jumlahPelaksana": 0,
      "daftarPelaksana": [],
      "laporan": null,
      "peranSaya": null
    }
  ],
  "meta": {
    "page": 1,
    "per_page": 20,
    "total": 5,
    "total_pages": 1,
    "belumSelesai": 3,
    "perluDisposisi": 1,
    "requestId": "req_mxqvyxdg"
  }
}
```

Catatan:
- `belumSelesai` menghitung tugas berstatus selain `selesai` pada cakupan pengguna.
- `perluDisposisi` menghitung tugas dengan `disposisi.diterimaKadis === false` (relevan untuk Kadis).
- Bila `status=selesai`, `laporan` minimal memuat `catatan`, `waktuSelesai`, `tanggalSelesai`, `ringkasanHasil`, dan `evidence`.

**Error:**

| Status | Code | Kondisi |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `status`, `page`, atau `per_page` tidak valid |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 429 | `RATE_LIMITED` | Melebihi batas permintaan |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

---

### 6.2 Detail Tugas Tambahan

`GET /tugas-tambahan/{id}`

Mengembalikan satu tugas lengkap untuk semua peran yang berhak. Respons berupa superset agar `TugasTambahanDetailView.vue` (pemotongan TPP) dan komponen alur tugas tambahan sama-sama terpenuhi.

**Path Parameter:** `id` (string, wajib) — contoh `tt_001`

**Contoh Respons `200` (tugas selesai):**

```json
{
  "data": {
    "id": "tt_004",
    "kode": "TT-2026-004",
    "judul": "Inventarisasi Aset Ruang Kelas",
    "ringkasan": "Inventarisasi dan pemutakhiran daftar aset ruang kelas pada satuan pendidikan di lingkungan Dinas Pendidikan sesuai format kartu inventaris barang.",
    "deskripsi": "Inventarisasi dan pemutakhiran daftar aset ruang kelas pada satuan pendidikan di lingkungan Dinas Pendidikan sesuai format kartu inventaris barang.",
    "opd": "Dinas Pendidikan",
    "bidang": "Bidang Pembinaan Ketenagaan",
    "prioritas": "rendah",
    "tanggalMulai": "2026-12-01",
    "tenggatWaktu": "2026-12-12T16:00:00+08:00",
    "status": "selesai",
    "disposisi": {
      "diterimaKadis": true,
      "penerima": ["sekretaris", "kabid"],
      "catatan": "Lengkapi dokumentasi foto dan berita acara sebelum laporan akhir dikirim."
    },
    "catatanDisposisi": "Lengkapi dokumentasi foto dan berita acara sebelum laporan akhir dikirim.",
    "jumlahPelaksana": 2,
    "daftarPelaksana": [
      {
        "id": "pgw_002",
        "nama": "Budi Santoso, S.E.",
        "nip": "19870410 201101 1 003",
        "jabatan": "Analis Kinerja",
        "eselonId": 98,
        "persentase": 5,
        "status": "selesai",
        "saya": false
      },
      {
        "id": "pgw_004",
        "nama": "Andi Pratama, S.Kom.",
        "nip": "19911102 201801 1 005",
        "jabatan": "Pengelola Sistem Informasi",
        "eselonId": 99,
        "persentase": 5,
        "status": "selesai",
        "saya": false
      }
    ],
    "pelaksana": [
      {
        "id": "pgw_002",
        "nama": "Budi Santoso, S.E.",
        "nip": "19870410 201101 1 003",
        "jabatan": "Analis Kinerja",
        "persentase": 5,
        "saya": false
      },
      {
        "id": "pgw_004",
        "nama": "Andi Pratama, S.Kom.",
        "nip": "19911102 201801 1 005",
        "jabatan": "Pengelola Sistem Informasi",
        "persentase": 5,
        "saya": false
      }
    ],
    "laporan": {
      "catatan": "Inventarisasi selesai untuk 36 ruang kelas. Seluruh data telah diverifikasi dan dilengkapi dokumentasi foto serta berita acara.",
      "waktuSelesai": "2026-12-11T14:20:00+08:00",
      "evidence": [
        {
          "id": "ev_01JHF8Z6Q4X9R2T7V3M5N8K1P0",
          "namaFile": "Laporan Final Inventarisasi Aset.pdf",
          "tipeFile": "application/pdf",
          "ukuran": 3420000,
          "url": "/tugas-tambahan/tt_004/evidence/ev_01JHF8Z6Q4X9R2T7V3M5N8K1P0"
        },
        {
          "id": "ev_01JHF9A1B2C3D4E5F6G7H8J9K0",
          "namaFile": "Dokumentasi Ruang Kelas.jpg",
          "tipeFile": "image/jpeg",
          "ukuran": 860000,
          "url": "/tugas-tambahan/tt_004/evidence/ev_01JHF9A1B2C3D4E5F6G7H8J9K0"
        }
      ],
      "ringkasanHasil": "Inventarisasi selesai untuk 36 ruang kelas. Seluruh data telah diverifikasi dan dilengkapi dokumentasi foto serta berita acara.",
      "tanggalSelesai": "2026-12-11T14:20:00+08:00",
      "bukti": {
        "id": "ev_01JHF8Z6Q4X9R2T7V3M5N8K1P0",
        "namaFile": "Laporan Final Inventarisasi Aset.pdf",
        "tipeFile": "application/pdf",
        "ukuran": 3420000,
        "url": "/tugas-tambahan/tt_004/evidence/ev_01JHF8Z6Q4X9R2T7V3M5N8K1P0"
      },
      "statusVerifikasi": "disetujui"
    },
    "lampiran": {
      "nama": "Surat Tugas dan Format Laporan TT-2026-004.pdf",
      "ukuran": "248 KB",
      "url": "/tugas-tambahan/tt_004/lampiran"
    },
    "kaban": {
      "nama": "Drs. Hasanudin Mappalewa, M.Si.",
      "nip": "19680512 199003 1 004",
      "jabatan": "Kepala Dinas Pendidikan",
      "persentase": 15
    },
    "sekretaris": {
      "nama": "Dra. Sri Wahyuni, M.Pd.",
      "nip": "19720308 199803 2 003",
      "jabatan": "Sekretaris Dinas Pendidikan",
      "persentase": 10
    },
    "kabid": {
      "nama": "Drs. Abdul Rahman, M.Pd.",
      "nip": "19750921 200003 1 002",
      "jabatan": "Kepala Bidang Pembinaan Ketenagaan",
      "persentase": 10
    },
    "statusPemotongan": "tidak_berlaku",
    "pemotongan": [
      {
        "urutan": 1,
        "jabatan": "Kaban / Kadis",
        "nama": "Drs. Hasanudin Mappalewa, M.Si.",
        "nip": "19680512 199003 1 004",
        "persentase": 15
      },
      {
        "urutan": 2,
        "jabatan": "Sekretaris",
        "nama": "Dra. Sri Wahyuni, M.Pd.",
        "nip": "19720308 199803 2 003",
        "persentase": 10
      },
      {
        "urutan": 3,
        "jabatan": "Kabid",
        "nama": "Drs. Abdul Rahman, M.Pd.",
        "nip": "19750921 200003 1 002",
        "persentase": 10
      },
      {
        "urutan": 4,
        "jabatan": "Pelaksana",
        "nama": "Budi Santoso, S.E., Andi Pratama, S.Kom.",
        "nip": null,
        "daftar": [
          {
            "id": "pgw_002",
            "nama": "Budi Santoso, S.E.",
            "nip": "19870410 201101 1 003",
            "saya": false
          },
          {
            "id": "pgw_004",
            "nama": "Andi Pratama, S.Kom.",
            "nip": "19911102 201801 1 005",
            "saya": false
          }
        ],
        "persentase": 5
      }
    ]
  },
  "meta": {
    "requestId": "req_mxqvyxdg"
  }
}
```

**Error:**

| Status | Code | Kondisi |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 403 | `FORBIDDEN` | Pengguna tidak berhak mengakses tugas ini |
| 404 | `TUGAS_NOT_FOUND` | ID tugas tidak ditemukan |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

---

### 6.3 Daftar Penerima Disposisi

`GET /tugas-tambahan/penerima-disposisi?tugasId={id}`

Mengambil Sekretaris dan seluruh Kepala Bidang dalam OPD yang terkait dengan tugas. Kepala Dinas memilih penerima berdasarkan ID pegawai dari respons endpoint ini.

**Autentikasi:** Bearer JWT — peran Kadis

**Respons `200`:** `data` berupa array pegawai dengan field `id`, `nama`, `nip`, `jabatan`, `eselonId`, `eselonLabel`, `eselonShort`, `jenisPenerima`, dan `penerima`. Eselon III.a (31) ditandai `sekretaris`; Eselon III.b (32) ditandai `kabid`.

### 6.4 Kirim Disposisi Kepala Dinas

`POST /tugas-tambahan/{id}/disposisi`

Menerima tugas dan meneruskan disposisi ke Sekretaris dan/atau Kepala Bidang. Setelah berhasil, `disposisi.diterimaKadis` menjadi `true` dan langkah disposisi terkunci; penerima `kabid` membuka panel penugasan Kabid.

**Autentikasi:** Bearer JWT — peran `kadis` (Eselon 21/22)

**Path Parameter:** `id`

**Request Body:**

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `penerima` | string[] | Ya | Jenis penerima terpilih; nilai: `sekretaris` \| `kabid` |
| `penerimaPegawaiIds` | string[] | Ya | ID pegawai yang dicentang dari `GET /tugas-tambahan/penerima-disposisi` |
| `catatan` | string | Tidak | Instruksi opsional, maksimal 500 karakter; default `""` |

```json
{
  "penerima": ["sekretaris", "kabid"],
  "penerimaPegawaiIds": ["pgw_197808222006042015", "pgw_197708162006042030"],
  "catatan": "Mohon utamakan penyusunan data capaian kinerja. Koordinasikan dengan seluruh pengelola kepegawaian bidang sebelum laporan diserahkan."
}
```

**Respons `200`:**

`data` berisi `TugasTambahanDetail` lengkap dengan perubahan:

```json
{
  "data": {
    "id": "tt_001",
    "disposisi": {
      "diterimaKadis": true,
      "penerima": ["sekretaris", "kabid"],
      "catatan": "Mohon utamakan penyusunan data capaian kinerja. Koordinasikan dengan seluruh pengelola kepegawaian bidang sebelum laporan diserahkan."
    }
  },
  "meta": {
    "requestId": "req_mxqvyxdg"
  }
}
```

> Field lain pada `data` mengikuti skema `TugasTambahanDetail` lengkap (lihat §4.2).

**Validasi & Error:**

| Status | Code | Kondisi |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Body bukan JSON valid; `penerima` kosong/bukan array/berisi nilai tidak dikenal; `catatan` > 500 karakter |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 403 | `FORBIDDEN` | Pengguna bukan Kadis atau tugas di luar kewenangan OPD-nya |
| 404 | `TUGAS_NOT_FOUND` | Tugas tidak ditemukan |
| 409 | `DISPOSISI_SUDAH_DIKIRIM` | `disposisi.diterimaKadis` sudah `true` (termasuk request ganda/konkuren) |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

Contoh error validasi:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Pilih minimal 1 penerima disposisi.",
    "details": [
      {
        "field": "penerima",
        "code": "MIN_ONE",
        "message": "Pilih minimal 1 penerima disposisi."
      }
    ]
  }
}
```

---

### 6.5 Pencarian Referensi Pegawai

`GET /pegawai`

Mencari pegawai aktif untuk searchable multi-select pelaksana. Pencarian mencocokkan nama, NIP (spasi diabaikan), jabatan, kode eselon, dan label eselon secara case-insensitive.

**Autentikasi:** Bearer JWT — peran `kabid`

**Query Parameter:**

| Parameter | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `q` | string | Tidak | Kata kunci; jika kosong mengembalikan daftar pegawai aktif |
| `eselon` | string | Tidak | Filter kode eselon, boleh dipisah koma: `21,22,31,41,98,99` |
| `page` | integer | Tidak | Default `1` |
| `per_page` | integer | Tidak | Default `20`, maks `50` |

Contoh: `GET /pegawai?q=rani&eselon=41,98,99&page=1&per_page=20`

**Respons `200`:**

```json
{
  "data": [
    {
      "id": "pgw_001",
      "nama": "Rani Anggraini, S.Kom.",
      "nip": "19920315 201001 2 002",
      "jabatan": "Analis Kepegawaian Ahli Muda",
      "eselonId": 98,
      "eselonLabel": "JF Penyetaraan / Khusus (98)",
      "eselonShort": "JF 98"
    }
  ],
  "meta": {
    "page": 1,
    "per_page": 20,
    "total": 12,
    "total_pages": 1,
    "requestId": "req_mxqvyxdg"
  }
}
```

**Error:**

| Status | Code | Kondisi |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `eselon` tidak dikenal atau `page`/`per_page` tidak valid |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 403 | `FORBIDDEN` | Pengguna bukan Kabid |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

---

### 6.6 Tetapkan / Perbarui Tim Pelaksana

`PUT /tugas-tambahan/{id}/pelaksana`

Kabid menetapkan daftar pelaksana. Bersifat **replace** (idempotent): daftar yang dikirim menggantikan `daftarPelaksana` sebelumnya. Status pelaksana lama yang tetap dipertahankan tidak direset; pelaksana baru berstatus `proses`.

**Autentikasi:** Bearer JWT — peran `kabid` dengan hak akses bidang

**Path Parameter:** `id`

**Request Body:**

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `pelaksanaIds` | string[] | Ya | Minimal 1 ID pegawai unik dan valid; urutan dipertahankan sesuai yang dikirim |

```json
{
  "pelaksanaIds": ["pgw_001", "pgw_005"]
}
```

**Respons `200`:**

`data` berisi `TugasTambahanDetail` lengkap; bagian yang berubah:

```json
{
  "data": {
    "id": "tt_002",
    "disposisi": {
      "diterimaKadis": true,
      "penerima": ["sekretaris", "kabid"],
      "catatan": "Pastikan data yang diperbarui sudah diverifikasi dengan berkas fisik kepegawaian."
    },
    "jumlahPelaksana": 2,
    "daftarPelaksana": [
      {
        "id": "pgw_001",
        "nama": "Rani Anggraini, S.Kom.",
        "nip": "19920315 201001 2 002",
        "jabatan": "Analis Kepegawaian Ahli Muda",
        "eselonId": 98,
        "persentase": 5,
        "status": "proses"
      },
      {
        "id": "pgw_005",
        "nama": "Dewi Lestari, S.E.",
        "nip": "19920918 201601 2 004",
        "jabatan": "Bendahara Pengeluaran Pembantu",
        "eselonId": 99,
        "persentase": 5,
        "status": "proses"
      }
    ]
  },
  "meta": {
    "requestId": "req_mxqvyxdg"
  }
}
```

**Aturan & Error:**

| Status | Code | Kondisi |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `pelaksanaIds` kosong/bukan array/duplikat/berisi ID tidak dikenal |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 403 | `FORBIDDEN` | Pengguna bukan Kabid atau di luar bidang tugas |
| 403 | `PANEL_PENUGASAN_TERKUNCI` | `disposisi.diterimaKadis === false` atau `disposisi.penerima` tidak memuat `kabid` |
| 404 | `TUGAS_NOT_FOUND` | Tugas tidak ditemukan |
| 409 | `TUGAS_SUDAH_SELESAI` | Tugas sudah berstatus `selesai` |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

> Jika tim kosong dikirim, server harus menolak (`400`) — UI juga menonaktifkan tombol simpan saat tidak ada pelaksana.

---

### 6.7 Kirim Laporan & Bukti Evidence

`POST /tugas-tambahan/{id}/laporan`

Pelaksana mengirim ringkasan hasil pekerjaan beserta minimal 1 bukti evidence. Request memakai `multipart/form-data`. Selain dipanggil dengan tombol **"Kirim Laporan & Tandai Selesai"**, endpoint ini adalah satu-satunya cara mengubah status tugas menjadi `selesai`.

**Autentikasi:** Bearer JWT — pengguna harus terdaftar di `daftarPelaksana` tugas

**Path Parameter:** `id`

**Content-Type:** `multipart/form-data`

**Form Fields:**

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `catatan` | string | Ya | Ringkasan hasil pekerjaan, tidak kosong setelah trim, maksimal 1000 karakter |
| `evidence` | file (repeatable) | Ya | Minimal 1 file; ulangi field `evidence` untuk setiap file. Format & ukuran mengikuti §4.6 |

Contoh `curl`:

```bash
curl -X POST \
  "http://localhost:3001/tugas-tambahan/tt_003/laporan" \
  -H "Authorization: Bearer eyJhbGciOi..." \
  -F "catatan=Rekonsiliasi data TPP dengan SIMGAJI selesai. Ditemukan 12 selisih yang telah ditindaklanjuti bendahara." \
  -F "evidence=@laporan-rekonsiliasi.pdf;type=application/pdf" \
  -F "evidence=@bukti-tindaklanjut.jpg;type=image/jpeg"
```

Contoh request multipart (struktur):

```http
POST /tugas-tambahan/tt_003/laporan HTTP/1.1
Authorization: Bearer eyJhbGciOi...
Content-Type: multipart/form-data; boundary=----WebKitFormBoundaryABC

------WebKitFormBoundaryABC
Content-Disposition: form-data; name="catatan"

Rekonsiliasi data TPP dengan SIMGAJI selesai. Ditemukan 12 selisih yang telah ditindaklanjuti bendahara.
------WebKitFormBoundaryABC
Content-Disposition: form-data; name="evidence"; filename="laporan-rekonsiliasi.pdf"
Content-Type: application/pdf

<binary>
------WebKitFormBoundaryABC
Content-Disposition: form-data; name="evidence"; filename="bukti-tindaklanjut.jpg"
Content-Type: image/jpeg

<binary>
------WebKitFormBoundaryABC--
```

**Perilaku server:**

1. Validasi seluruh file **sebelum** menyimpan apa pun. Jika 1 file tidak valid, seluruh permintaan ditolak dan tidak ada perubahan status.
2. Simpan file ke penyimpanan privat (object storage), buat record evidence dengan `id`, `namaFile`, `tipeFile`, `ukuran`, dan `url` terautentikasi.
3. Set `status = "selesai"`, `laporan.catatan`, `laporan.waktuSelesai = now()` (WITA), `laporan.evidence`.
4. Set seluruh item `daftarPelaksana.status = "selesai"`.
5. Kembalikan `TugasTambahanDetail` terbaru agar UI dapat memperbarui payload secara real-time.

**Respons `201`:**

```json
{
  "data": {
    "id": "tt_003",
    "kode": "TT-2026-003",
    "status": "selesai",
    "laporan": {
      "catatan": "Rekonsiliasi data TPP dengan SIMGAJI selesai. Ditemukan 12 selisih yang telah ditindaklanjuti bendahara.",
      "waktuSelesai": "2026-12-28T10:15:00+08:00",
      "evidence": [
        {
          "id": "ev_01JHG2A3B4C5D6E7F8G9H0J1K2",
          "namaFile": "laporan-rekonsiliasi.pdf",
          "tipeFile": "application/pdf",
          "ukuran": 1843200,
          "url": "/tugas-tambahan/tt_003/evidence/ev_01JHG2A3B4C5D6E7F8G9H0J1K2"
        },
        {
          "id": "ev_01JHG2B4C5D6E7F8G9H0J1K2L3",
          "namaFile": "bukti-tindaklanjut.jpg",
          "tipeFile": "image/jpeg",
          "ukuran": 860000,
          "url": "/tugas-tambahan/tt_003/evidence/ev_01JHG2B4C5D6E7F8G9H0J1K2L3"
        }
      ],
      "ringkasanHasil": "Rekonsiliasi data TPP dengan SIMGAJI selesai. Ditemukan 12 selisih yang telah ditindaklanjuti bendahara.",
      "tanggalSelesai": "2026-12-28T10:15:00+08:00",
      "bukti": {
        "id": "ev_01JHG2A3B4C5D6E7F8G9H0J1K2",
        "namaFile": "laporan-rekonsiliasi.pdf",
        "tipeFile": "application/pdf",
        "ukuran": 1843200,
        "url": "/tugas-tambahan/tt_003/evidence/ev_01JHG2A3B4C5D6E7F8G9H0J1K2"
      },
      "statusVerifikasi": "menunggu"
    },
    "daftarPelaksana": [
      {
        "id": "pgw_001",
        "nama": "Rani Anggraini, S.Kom.",
        "nip": "19920315 201001 2 002",
        "jabatan": "Analis Kepegawaian Ahli Muda",
        "eselonId": 98,
        "persentase": 5,
        "status": "selesai"
      },
      {
        "id": "pgw_005",
        "nama": "Dewi Lestari, S.E.",
        "nip": "19920918 201601 2 004",
        "jabatan": "Bendahara Pengeluaran Pembantu",
        "eselonId": 99,
        "persentase": 5,
        "status": "selesai"
      }
    ]
  },
  "meta": {
    "requestId": "req_mxqvyxdg"
  }
}
```

> Field lain pada `data` mengikuti `TugasTambahanDetail` lengkap.

**Validasi & Error:**

| Status | Code | Kondisi |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `catatan` kosong/whitespace; `catatan` > 1000 karakter; field `evidence` tidak ada |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 403 | `FORBIDDEN` | Pengguna bukan pelaksana yang ditugaskan pada tugas ini |
| 404 | `TUGAS_NOT_FOUND` | Tugas tidak ditemukan |
| 409 | `TUGAS_SUDAH_SELESAI` | Tugas sudah `selesai`; laporan tidak dapat dikirim ganda |
| 409 | `PELAKSANA_BELUM_DITETAPKAN` | `daftarPelaksana` kosong |
| 413 | `PAYLOAD_TOO_LARGE` | Total body multipart melebihi batas transport server (konfigurasi minimal harus mengakomodasi beberapa file 5 MB) |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` bukan `multipart/form-data` |
| 422 | `EVIDENCE_INVALID` | Ada file dengan format tidak diizinkan, ekstensi/MIME tidak cocok, atau ukuran > 5 MB per file; rincian pada `details` |
| 429 | `RATE_LIMITED` | Melebihi batas permintaan |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

Contoh error file:

```json
{
  "error": {
    "code": "EVIDENCE_INVALID",
    "message": "Satu atau lebih bukti evidence tidak valid.",
    "details": [
      {
        "field": "evidence[0]",
        "file": "instruksi.exe",
        "code": "UNSUPPORTED_FORMAT",
        "message": "Format tidak didukung. Gunakan PDF, DOCX, JPG, JPEG, PNG, atau WEBP."
      },
      {
        "field": "evidence[1]",
        "file": "foto-besar.png",
        "code": "FILE_TOO_LARGE",
        "message": "Ukuran file melebihi 5 MB (6,4 MB)."
      }
    ]
  }
}
```

---

### 6.8 Batalkan Laporan (Revisi)

`DELETE /tugas-tambahan/{id}/laporan`

Membatalkan laporan yang sudah dikirim untuk keperluan revisi. Status tugas kembali `belum_selesai`, seluruh pelaksana kembali `proses`, dan bukti evidence sebelumnya tidak lagi aktif sehingga harus diunggah ulang. File evidence lama dapat diarsipkan/dihapus sesuai kebijakan retensi audit.

**Autentikasi:** Bearer JWT — pengguna terdaftar di `daftarPelaksana`

**Path Parameter:** `id`

**Respons `200`:**

`data` berisi `TugasTambahanDetail` lengkap; bagian yang berubah:

```json
{
  "data": {
    "id": "tt_003",
    "status": "belum_selesai",
    "laporan": null,
    "jumlahPelaksana": 2,
    "daftarPelaksana": [
      {
        "id": "pgw_001",
        "nama": "Rani Anggraini, S.Kom.",
        "status": "proses"
      },
      {
        "id": "pgw_005",
        "nama": "Dewi Lestari, S.E.",
        "status": "proses"
      }
    ]
  },
  "meta": {
    "requestId": "req_mxqvyxdg"
  }
}
```

**Error:**

| Status | Code | Kondisi |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 403 | `FORBIDDEN` | Pengguna bukan pelaksana pada tugas ini |
| 404 | `TUGAS_NOT_FOUND` | Tugas tidak ditemukan |
| 409 | `LAPORAN_TIDAK_ADA` | Tugas belum `selesai` atau `laporan` sudah `null` |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

> UI saat ini menyimpan catatan laporan sebelumnya di memori untuk diisikan kembali ke form setelah pembatalan (`src/components/tugas-tambahan/PelaporanView.vue`). Bila backend ingin mendukung prefilling lintas sesi, field catatan dapat disimpan sementara di audit log; tidak wajib dikembalikan oleh endpoint ini.

---

### 6.9 Unduh Evidence

`GET /tugas-tambahan/{id}/evidence/{evidenceId}`

Mengembalikan konten file evidence secara terautentikasi (bukan URL publik permanen). Dapat dipakai untuk pratinjau/unduh bukti.

**Autentikasi:** Bearer JWT — pengguna yang berhak melihat detail tugas

**Path Parameter:**

| Nama | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `id` | string | Ya | ID tugas |
| `evidenceId` | string | Ya | ID evidence dari `laporan.evidence[].id` |

**Respons `200`:**

```http
Content-Type: application/pdf
Content-Disposition: inline; filename="laporan-rekonsiliasi.pdf"
Content-Length: 1843200
Cache-Control: private, no-store
```

Body berupa biner file.

**Error:**

| Status | Code | Kondisi |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 403 | `FORBIDDEN` | Pengguna tidak berhak mengakses tugas/evidence |
| 404 | `TUGAS_NOT_FOUND` | Tugas tidak ditemukan |
| 404 | `EVIDENCE_NOT_FOUND` | Evidence tidak ada atau sudah dihapus karena laporan dibatalkan |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

### 6.10 Unduh Lampiran Pendukung

`GET /tugas-tambahan/{id}/lampiran`

Mengunduh lampiran pendukung yang diberikan admin (berbeda dari evidence laporan pelaksana). Path ini dapat dipakai sebagai nilai `lampiran.url` pada detail tugas.

**Autentikasi:** Bearer JWT — pengguna yang berhak melihat detail tugas

**Respons `200`:** biner file dengan `Content-Type` sesuai file dan `Content-Disposition: attachment; filename="..."`.

**Error:**

| Status | Code | Kondisi |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 403 | `FORBIDDEN` | Pengguna tidak berhak mengakses tugas |
| 404 | `TUGAS_NOT_FOUND` | Tugas tidak ditemukan |
| 404 | `LAMPIRAN_NOT_FOUND` | Tugas tidak memiliki lampiran |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

---

## 7. Ringkasan Kode Error

| HTTP | Code | Deskripsi |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Field wajib kosong, format data tidak valid, atau batas panjang terlampaui |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 403 | `FORBIDDEN` | Peran atau cakupan pengguna tidak berhak |
| 403 | `PANEL_PENUGASAN_TERKUNCI` | Disposisi belum dikirim ke `kabid` |
| 404 | `TUGAS_NOT_FOUND` | Tugas tambahan tidak ditemukan |
| 404 | `EVIDENCE_NOT_FOUND` | Evidence tidak ditemukan |
| 404 | `LAMPIRAN_NOT_FOUND` | Lampiran tidak ditemukan |
| 409 | `DISPOSISI_SUDAH_DIKIRIM` | Disposisi sudah terkunci |
| 409 | `TUGAS_SUDAH_SELESAI` | Tugas sudah selesai |
| 409 | `PELAKSANA_BELUM_DITETAPKAN` | Belum ada tim pelaksana |
| 409 | `LAPORAN_TIDAK_ADA` | Tidak ada laporan untuk dibatalkan |
| 413 | `PAYLOAD_TOO_LARGE` | Body permintaan melebihi batas transport |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Upload laporan bukan `multipart/form-data` |
| 422 | `EVIDENCE_INVALID` | Format/MIME/ukuran evidence tidak valid |
| 429 | `RATE_LIMITED` | Melebihi batas permintaan |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

---

## 8. Pemetaan ke UI yang Sudah Diimplementasikan

| Lokasi UI / Service | Kebutuhan API | Endpoint / field |
| --- | --- | --- |
| `src/views/BerandaView.vue` (`getTugasTambahan`) | Daftar 5 tugas terbaru | `GET /tugas-tambahan?per_page=5`; memakai `ringkasan`, `status`, `tenggatWaktu`, `laporan.tanggalSelesai` |
| `src/views/TugasTambahanDetailView.vue` (`getTugasTambahanDetail`) | Detail + pemotongan | `GET /tugas-tambahan/{id}`; memakai `deskripsi`, `pelaksana`, `pemotongan`, `statusPemotongan`, `laporan.ringkasanHasil`, `laporan.bukti`, `lampiran` |
| `src/components/tugas-tambahan/DisposisiView.vue` | Daftar tugas & aksi disposisi | `GET /tugas-tambahan` + `POST /tugas-tambahan/{id}/disposisi`; field `disposisi.diterimaKadis`, `disposisi.penerima`, `disposisi.catatan` |
| `src/components/tugas-tambahan/PenugasanView.vue` | Daftar tugas, pencarian pegawai, simpan tim | `GET /tugas-tambahan`, `GET /pegawai?q=...`, `PUT /tugas-tambahan/{id}/pelaksana`; field `daftarPelaksana`, `jumlahPelaksana` |
| `src/components/tugas-tambahan/PelaporanView.vue` | Daftar tugas, kirim laporan, batalkan laporan | `GET /tugas-tambahan`, `POST /tugas-tambahan/{id}/laporan`, `DELETE /tugas-tambahan/{id}/laporan`; field `laporan.catatan`, `laporan.evidence`, `daftarPelaksana[].status` |
| `src/views/TugasTambahanView.vue` | Deteksi peran | `GET /login/info` atau `GET /profil` → `idEselon`; aksi server tetap mengesahkan peran dari token |
| `src/data/tugasTambahan.js` | Validasi file di klien | Server wajib memvalidasi ulang: ekstensi/MIME dan `EVIDENCE_MAX_SIZE = 5 MB` |
| `src/data/eselon.js` | Referensi kode eselon | `21`, `22`, `31`, `41`, `98`, `99`; dipakai sebagai filter `GET /pegawai` |

**Status integrasi saat ini:** seluruh endpoint pada dokumen ini sudah diimplementasikan di mock server (`mock/server.cjs`) dan didaftarkan pada OpenAPI (`mock/openapi.cjs`) untuk pengujian lokal. Komponen alur kerja (`DisposisiView`, `PenugasanView`, `PelaporanView`) sudah memanggil API melalui `src/services/tugasTambahan.service.js` dan Pinia store `src/stores/tugasTambahan.js`; base URL mengikuti `VITE_API_BASE_URL` (bukan data mock lokal). Mock server hanya dipakai bila `VITE_API_BASE_URL` diarahkan ke server mock.

---

## 9. Keamanan & Non-Fungsional

- **Otorisasi server-side:** ambil identitas dari token (`sub`), verifikasi kepemilikan/role berdasarkan data pegawai. Jangan percaya `id` pelaksana, peran, atau persentase dari body.
- **Transaksi atomik:** perubahan `disposisi`, `pelaksana`, `laporan`, dan pembatalan harus atomik. Gunakan transaksi/row lock untuk mencegah dua permintaan disposisi atau dua laporan bersamaan (`409`).
- **Upload aman:**
  - Terima file hanya lewat `multipart/form-data`; batasi ukuran per file 5 MB dan total request sesuai konfigurasi server.
  - Sanitasi nama file (tanpa path traversal), simpan dengan nama internal ULID, bukan nama asli.
  - Cocokkan ekstensi dengan MIME dan magic bytes; tolak file yang tidak sesuai.
  - Simpan di penyimpanan privat; akses hanya lewat `GET .../evidence/{evidenceId}` atau signed URL berumur pendek. Jangan ekspos bucket publik.
  - Disarankan pemindaian malware/antivirus untuk file yang diunggah.
- **Audit log:** catat aktor, waktu, IP, aksi (`disposisi`, `tetapkan_pelaksana`, `kirim_laporan`, `batalkan_laporan`), serta nilai sebelum/sesudah; pertahankan minimal 12 bulan.
- **Privasi & retensi:** file evidence dapat dihapus/diarsipkan saat laporan dibatalkan; metadata laporan dan audit tetap disimpan sesuai kebijakan retensi instansi.
- **Idempotensi & konflik:**
  - `POST /disposisi`: request kedua ditolak `409 DISPOSISI_SUDAH_DIKIRIM`.
  - `PUT /pelaksana`: idempotent untuk daftar yang sama.
  - `POST /laporan`: ditolak `409 TUGAS_SUDAH_SELESAI` jika sudah selesai.
  - `DELETE /laporan`: ditolak `409 LAPORAN_TIDAK_ADA` jika tidak ada laporan aktif.
- **Konsistensi payload:** setiap respons mutasi mengembalikan `TugasTambahanDetail` terbaru sehingga `PayloadPreview` dan state UI dapat langsung mencerminkan perubahan tanpa memuat ulang halaman.
