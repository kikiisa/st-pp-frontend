# e-TPP Biometric API

Spesifikasi API biometrik perangkat (WebAuthn) untuk aplikasi **e-TPP Kabupaten Gorontalo**.

> **Prinsip privasi:** data biometrik mentah (sidik jari, wajah, atau pola biometrik lain) **tidak pernah dikirim ke server**. Browser dan sistem operasi memverifikasi fingerprint, Face ID, Windows Hello, atau PIN perangkat. Server hanya menyimpan credential ID WebAuthn, kunci publik, metadata perangkat, dan audit log.

---

## Informasi Umum

| Item | Keterangan |
| --- | --- |
| Versi API | `1.0.0` |
| Format | JSON (`application/json`) |
| Autentikasi | Bearer JWT (`Authorization: Bearer <access_token>`) |
| Base URL Produksi | `https://sso-bkpsdm.gorontalokab.go.id` |
| Base URL Lokal | `http://localhost:8000` |
| Metode biometrik | `perangkat` (WebAuthn platform authenticator) |
| Kebutuhan klien | HTTPS atau `localhost` + browser dengan WebAuthn |

### Ringkasan Endpoint

| # | Method | Path | Auth | Deskripsi |
| --- | --- | --- | --- | --- |
| 1 | `POST` | `/auth/biometric/device/register` | Ya | Daftarkan credential biometrik perangkat |
| 2 | `GET` | `/biometric/status` | Ya | Cek status biometrik perangkat |
| 3 | `DELETE` | `/biometric/status` | Ya | Cabut biometrik perangkat |
| 4 | `GET` | `/biometric/audit-logs` | Ya | Riwayat aktivitas biometrik |

> Tidak ada endpoint pemindaian wajah, unggah gambar, atau verifikasi liveness. Verifikasi biometrik dilakukan sepenuhnya di perangkat oleh authenticator.

### Format Respons Error

Semua error menggunakan format:

```json
{
  "error": {
    "code": "BIOMETRIC_NOT_FOUND",
    "message": "Biometrik perangkat belum terdaftar.",
    "details": null
  }
}
```

| Status | Code | Kondisi |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Credential atau metode tidak valid |
| 401 | `UNAUTHORIZED` | Token tidak ada atau kedaluwarsa |
| 404 | `BIOMETRIC_NOT_FOUND` | Biometrik perangkat tidak ditemukan saat pencabutan |
| 409 | `BIOMETRIC_ALREADY_REGISTERED` | Biometrik perangkat sudah terdaftar |
| 500 | `INTERNAL_ERROR` | Kesalahan internal server |

---

## 1. Daftarkan Biometrik Perangkat

`POST /auth/biometric/device/register`

Mendaftarkan credential WebAuthn yang dibuat browser melalui `navigator.credentials.create` menggunakan platform authenticator. Server hanya menerima credential ID, kunci publik opsional, dan metadata perangkat.

**Autentikasi:** Bearer JWT

### Alur Klien

1. Pengguna membuka **Pengaturan Akun → Biometrik Perangkat**.
2. Klien memanggil `navigator.credentials.create()` dengan `authenticatorAttachment: "platform"` dan `userVerification: "required"`.
3. Perangkat meminta fingerprint, Face ID, Windows Hello, atau PIN.
4. Klien mengirim `credential.rawId` (base64url) ke endpoint ini.
5. Server menyimpan credential dan mengembalikan metadata-nya.

### Request Body

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `metode` | string | Ya | Harus `"perangkat"` |
| `credentialId` | string | Ya | Credential ID WebAuthn (base64url) dari `credential.rawId` |
| `publicKey` | string \| null | Tidak | Kunci publik WebAuthn (COSE) base64url, jika tersedia |
| `perangkat` | object | Tidak | `{ platform?: string, userAgent?: string }` |
| `timpa` | boolean | Tidak | Default `false`; jika `true`, credential lama diganti |

### Contoh Request

```json
{
  "metode": "perangkat",
  "credentialId": "9c9f3aV2rQ8mS4kP1xW7nJ6bH5tY0zL2dF8gA3cE",
  "publicKey": "pQECAyYgASFYIF7c2m1n...",
  "perangkat": {
    "platform": "Android",
    "userAgent": "Mozilla/5.0 (Linux; Android 14)"
  },
  "timpa": false
}
```

### Respons `201`

```json
{
  "data": {
    "id": "bio_01JHF8Z6Q4X9R2T7V3M5N8K1P0",
    "pegawaiId": "pgw_001",
    "metode": "perangkat",
    "credentialId": "9c9f3aV2rQ8mS4kP1xW7nJ6bH5tY0zL2dF8gA3cE",
    "status": "aktif",
    "perangkat": {
      "platform": "Android",
      "userAgent": "Mozilla/5.0 (Linux; Android 14)"
    },
    "terdaftarPada": "2026-12-16T08:30:00+08:00",
    "diperbaruiPada": "2026-12-16T08:30:00+08:00"
  }
}
```

### Error

| Status | Code | Kondisi |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `metode` bukan `"perangkat"` atau `credentialId` kosong |
| 401 | `UNAUTHORIZED` | Token tidak valid |
| 409 | `BIOMETRIC_ALREADY_REGISTERED` | Sudah terdaftar dan `timpa` bukan `true` |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

---

## 2. Cek Status Biometrik

`GET /biometric/status`

Mengembalikan status pendaftaran biometrik perangkat milik pegawai yang sedang terautentikasi.

**Autentikasi:** Bearer JWT

### Respons `200`

```json
{
  "data": {
    "terdaftar": true,
    "kredensial": {
      "id": "bio_01JHF8Z6Q4X9R2T7V3M5N8K1P0",
      "pegawaiId": "pgw_001",
      "metode": "perangkat",
      "credentialId": "9c9f3aV2rQ8mS4kP1xW7nJ6bH5tY0zL2dF8gA3cE",
      "status": "aktif",
      "perangkat": {
        "platform": "Android",
        "userAgent": "Mozilla/5.0 (Linux; Android 14)"
      },
      "terdaftarPada": "2026-12-16T08:30:00+08:00",
      "diperbaruiPada": "2026-12-16T08:30:00+08:00"
    }
  }
}
```

Jika belum terdaftar, `terdaftar` bernilai `false` dan `kredensial` bernilai `null`.

### Error

| Status | Code | Kondisi |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | Token tidak valid |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

---

## 3. Cabut Biometrik Perangkat

`DELETE /biometric/status`

Menonaktifkan credential biometrik perangkat aktif milik pegawai. Operasi dicatat di audit log. Credential privat di perangkat tidak dapat dihapus oleh server, tetapi tidak lagi dianggap aktif untuk akun ini.

**Autentikasi:** Bearer JWT

### Respons `204`

Tidak ada body respons.

### Error

| Status | Code | Kondisi |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | Token tidak valid |
| 404 | `BIOMETRIC_NOT_FOUND` | Biometrik perangkat belum terdaftar |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

---

## 4. Riwayat Aktivitas Biometrik

`GET /biometric/audit-logs`

Menampilkan audit log pendaftaran, pendaftaran ulang, dan pencabutan biometrik perangkat milik pegawai.

**Autentikasi:** Bearer JWT

### Query Parameter

| Parameter | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `limit` | integer | Tidak | Jumlah maksimum baris (1–100), default `20` |
| `sebelum` | string (ISO-8601) | Tidak | Cursor untuk paginasi ke belakang |

### Respons `200`

```json
{
  "data": [
    {
      "id": "bal_01JHF9A1B2C3D4E5F6G7H8J9K0",
      "aksi": "daftar",
      "hasil": "berhasil",
      "skorKecocokan": null,
      "alamatIp": "10.10.1.25",
      "dibuatPada": "2026-12-16T08:30:00+08:00"
    },
    {
      "id": "bal_01JHF9B2C3D4E5F6G7H8J9K0L1",
      "aksi": "cabut",
      "hasil": "berhasil",
      "skorKecocokan": null,
      "alamatIp": "10.10.1.25",
      "dibuatPada": "2026-12-16T09:12:00+08:00"
    }
  ],
  "meta": {
    "jumlah": 2,
    "berikutnya": "2026-12-16T09:12:00+08:00"
  }
}
```

### Nilai `aksi`

`daftar` · `daftar_ulang` · `cabut`

---

## Skema Database

**Engine:** MySQL 8 / MariaDB 10.6+  
**Database:** `etpp`

### Tabel `biometric_credentials`

Menyimpan satu credential WebAuthn aktif per pegawai. Tidak ada data biometrik mentah yang disimpan.

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| `id` | `CHAR(26)` | `PRIMARY KEY` | ULID kredensial |
| `pegawai_id` | `CHAR(26)` | `NOT NULL` | Referensi ke tabel `pegawai` |
| `metode` | `ENUM('perangkat')` | `NOT NULL DEFAULT 'perangkat'` | Metode biometrik |
| `credential_id` | `VARCHAR(1024)` | `NOT NULL` | Credential ID WebAuthn (base64url) |
| `public_key` | `TEXT` | `NULL` | Kunci publik WebAuthn (COSE) base64url |
| `perangkat_platform` | `VARCHAR(64)` | `NULL` | Platform perangkat saat pendaftaran |
| `perangkat_user_agent` | `VARCHAR(255)` | `NULL` | User agent perangkat saat pendaftaran |
| `status` | `ENUM('aktif','dicabut')` | `NOT NULL DEFAULT 'aktif'` | Status kredensial |
| `terdaftar_pada` | `DATETIME` | `NOT NULL` | Waktu pendaftaran |
| `diperbarui_pada` | `DATETIME` | `NOT NULL` | Waktu pembaruan terakhir |
| `dicabut_pada` | `DATETIME` | `NULL` | Waktu pencabutan |

**Indeks & relasi:**

- `UNIQUE (pegawai_id, metode)` — `uq_biometric_pegawai_metode`
- `UNIQUE (credential_id)` — `uq_biometric_credential_id`
- `INDEX (status)` — `idx_biometric_status`
- Foreign key `pegawai_id` → `pegawai(id)` (`ON DELETE CASCADE`)

### Tabel `biometric_audit_logs`

Catatan aktivitas biometrik perangkat tanpa data biometrik mentah.

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| `id` | `CHAR(26)` | `PRIMARY KEY` | ULID log |
| `pegawai_id` | `CHAR(26)` | `NULL` | Referensi pegawai |
| `credential_id` | `CHAR(26)` | `NULL` | Referensi kredensial |
| `aksi` | `ENUM(...)` | `NOT NULL` | `daftar`, `daftar_ulang`, `cabut` |
| `hasil` | `ENUM('berhasil','gagal')` | `NOT NULL` | Hasil aktivitas |
| `skor_kecocokan` | `DECIMAL(5,4)` | `NULL` | Tidak dipakai untuk WebAuthn; dipertahankan untuk kompatibilitas |
| `alamat_ip` | `VARCHAR(45)` | `NULL` | Alamat IP klien |
| `user_agent` | `VARCHAR(255)` | `NULL` | User agent perangkat |
| `pesan_kesalahan` | `VARCHAR(255)` | `NULL` | Pesan error jika gagal |
| `dibuat_pada` | `DATETIME` | `NOT NULL` | Waktu kejadian |

**Indeks & relasi:**

- `INDEX (pegawai_id, dibuat_pada)` — `idx_biometric_audit_pegawai_waktu`
- `INDEX (aksi, dibuat_pada)` — `idx_biometric_audit_aksi`
- Foreign key `pegawai_id` → `pegawai(id)` (`ON DELETE SET NULL`)

### DDL

```sql
CREATE TABLE biometric_credentials (
  id CHAR(26) PRIMARY KEY,
  pegawai_id CHAR(26) NOT NULL,
  metode ENUM('perangkat') NOT NULL DEFAULT 'perangkat',
  credential_id VARCHAR(1024) NOT NULL,
  public_key TEXT NULL,
  perangkat_platform VARCHAR(64) NULL,
  perangkat_user_agent VARCHAR(255) NULL,
  status ENUM('aktif','dicabut') NOT NULL DEFAULT 'aktif',
  terdaftar_pada DATETIME NOT NULL,
  diperbarui_pada DATETIME NOT NULL,
  dicabut_pada DATETIME NULL,
  UNIQUE KEY uq_biometric_pegawai_metode (pegawai_id, metode),
  UNIQUE KEY uq_biometric_credential_id (credential_id),
  KEY idx_biometric_status (status),
  CONSTRAINT fk_biometric_pegawai FOREIGN KEY (pegawai_id)
    REFERENCES pegawai(id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE biometric_audit_logs (
  id CHAR(26) PRIMARY KEY,
  pegawai_id CHAR(26) NULL,
  credential_id CHAR(26) NULL,
  aksi ENUM('daftar','daftar_ulang','cabut') NOT NULL,
  hasil ENUM('berhasil','gagal') NOT NULL,
  skor_kecocokan DECIMAL(5,4) NULL,
  alamat_ip VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  pesan_kesalahan VARCHAR(255) NULL,
  dibuat_pada DATETIME NOT NULL,
  KEY idx_biometric_audit_pegawai_waktu (pegawai_id, dibuat_pada),
  KEY idx_biometric_audit_aksi (aksi, dibuat_pada),
  CONSTRAINT fk_biometric_audit_pegawai FOREIGN KEY (pegawai_id)
    REFERENCES pegawai(id) ON DELETE SET NULL ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### Kebijakan Retensi

| Data | Kebijakan |
| --- | --- |
| Data biometrik mentah | Tidak pernah dikirim ke server; verifikasi dilakukan oleh authenticator perangkat |
| Credential perangkat | Disimpan selama status pegawai aktif; dicabut saat pengguna menonaktifkan biometrik |
| Audit log | Disimpan minimal 12 bulan untuk kebutuhan audit keamanan |