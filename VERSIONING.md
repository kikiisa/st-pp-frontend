# Standar Versioning ST-PP Frontend

Dokumen ini adalah standar penomoran versi ST-PP Frontend.
Nomor versi **tidak harus mulai dari `1.0.0`** — aplikasi yang masih
dalam pengembangan/staging memakai seri `0.y.z`, dan `1.0.0` baru
dipakai saat rilis stabil pertama untuk produksi.

## Format

```text
vMAJOR.MINOR.PATCH[-prerelease]
```

Contoh: `v0.1.0`, `v0.1.1`, `v0.2.0`, `v0.2.0-beta.1`, `v1.0.0`.

- Di `package.json` ditulis tanpa awalan `v`: `"version": "0.1.0"`.
- Di footer aplikasi ditampilkan dengan awalan `v`: `ST-PP v0.1.0`.
- Di GitHub, tag dan Release memakai format yang sama: `v0.1.0`.

Sumber kebenaran satu-satunya adalah field `version` di
`package.json`. Footer membaca nilai itu saat build
(`vite.config.js` → `src/version.js` → `src/components/AppFooter.vue`),
dan GitHub Release dibuat dari nilai yang sama oleh workflow
`.github/workflows/release.yml`. Jangan menulis nomor versi manual
di komponen atau dokumen lain.

## Arti tiap angka

| Bagian | Naik bila | Contoh |
| --- | --- | --- |
| `PATCH` | Perbaikan bug, teks, tampilan, atau performa tanpa fitur baru | `0.1.0` → `0.1.1` |
| `MINOR` | Fitur/modul baru yang kompatibel; selama seri `0.y.z`, perubahan yang tidak kompatibel juga menaikkan `MINOR` | `0.1.1` → `0.2.0` |
| `MAJOR` | Rilis stabil produksi pertama (`1.0.0`), lalu perubahan besar yang tidak kompatibel (alur/role/API berubah) | `0.9.0` → `1.0.0`, `1.4.2` → `2.0.0` |

Saat `MINOR` naik, `PATCH` kembali ke `0`. Saat `MAJOR` naik,
`MINOR` dan `PATCH` kembali ke `0`.

## Seri versi

- **`0.y.z` — pengembangan/staging.** Aplikasi belum dinyatakan
  stabil; alur, tampilan, dan kontrak API masih boleh berubah.
  Versi awal standar ini adalah **`0.1.0`**.
- **`1.0.0` — rilis stabil pertama** untuk produksi dan dipakai
  seluruh pengguna. Angka ini tidak dipakai hanya karena aplikasi
  sudah bisa dibuka, melainkan saat dinyatakan siap produksi.
- **Prerelease** memakai akhiran `-alpha.N`, `-beta.N`, atau
  `-rc.N` untuk rilis uji sebelum versi finalnya, contoh
  `0.2.0-beta.1` sebelum `0.2.0`. Urutannya:
  `alpha` < `beta` < `rc` < versi final.

## Kapan versi dinaikkan

Versi dinaikkan **per rilis**, bukan per commit. Commit biasa ke
`main` tanpa perubahan `package.json` tidak membuat versi baru.

Pemetaan jenis perubahan ke kenaikan versi:

| Jenis commit | Kenaikan |
| --- | --- |
| `fix:`, `perf:`, perbaikan teks/tampilan | `PATCH` |
| `feat:` fitur baru | `MINOR` |
| `feat!:` / `fix!:` / `BREAKING CHANGE:` | `MAJOR` (selama `0.y.z`: `MINOR`) |
| `docs:`, `chore:`, `refactor:` tanpa perubahan perilaku | tidak menaikkan versi sendiri; ikut rilis berikutnya |

## Cara merilis versi baru

1. Tentukan kenaikan versi dari tabel di atas, lalu jalankan salah
   satu perintah berikut (mengubah `package.json` dan
   `package-lock.json` sekaligus):

   ```bash
   npm version patch   # 0.1.0 -> 0.1.1
   npm version minor   # 0.1.1 -> 0.2.0
   npm version major   # 0.9.0 -> 1.0.0
   ```

2. Tambahkan entri versi baru di `CHANGELOG.md` dengan format
   `## [x.y.z] - YYYY-MM-DD`, berisi kelompok `Added`, `Changed`,
   `Fixed`, dan/atau `Removed` seperlunya.
3. Push ke `main`. Deploy berjalan seperti biasa, footer aplikasi
   menampilkan versi baru, dan workflow release membuat tag serta
   GitHub Release `v<x.y.z>` dengan catatan dari `CHANGELOG.md`.

## Contoh perjalanan versi

```text
0.1.0        versioning pertama, masih staging
0.1.1        perbaikan checklist disposisi
0.2.0        fitur tugas tambahan lengkap
0.2.1        perbaikan pencarian pelaksana
0.3.0-beta.1 uji fitur laporan baru
0.3.0        fitur laporan rilis
1.0.0        rilis stabil produksi pertama
1.0.1        perbaikan bug produksi
1.1.0        fitur baru setelah produksi
2.0.0        perubahan alur/role yang tidak kompatibel
```
