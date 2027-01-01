# Changelog

Semua perubahan penting ST-PP Frontend dicatat di file ini.
Format mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/)
dan penomoran versi mengikuti [Semantic Versioning](https://semver.org/lang/id/):
`MAJOR.MINOR.PATCH` (contoh: `0.1.0`).
Standar lengkapnya ada di `VERSIONING.md`.

Sumber kebenaran versi adalah field `version` di `package.json`.
Versi yang sama ditampilkan di footer aplikasi dan diterbitkan
sebagai tag + GitHub Release `v<version>` (lihat README, bagian
"Versioning & Release").

## [0.1.0] - 2027-01-01

### Added

- Versioning Semantic Versioning mulai dari `0.1.0` (seri
  pengembangan/staging; `1.0.0` untuk rilis stabil produksi
  pertama), dengan versi
  ditampilkan di footer aplikasi (navigasi bawah, splash, halaman
  masuk, dan profil) dari satu sumber di `package.json`.
- Workflow GitHub Release otomatis saat versi di `package.json`
  berubah di branch `main`.

### Fixed

- Checklist disposisi Kepala Dinas pada tugas tambahan tidak muncul
  karena parser eselon tidak mengenali format label API staging
  seperti `Eselon III.a (31)` dan `III.a 31`.
