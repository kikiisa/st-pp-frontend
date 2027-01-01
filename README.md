# ST-PP Frontend

Frontend ST-PP (e-TPP) Kabupaten Gorontalo: Vue 3 + Vite + Tailwind CSS,
dengan Pinia, Vue Router, dan Axios. Struktur folder dan relasi kode
dapat dilihat di `graphify-out/graph.json`.

## Menjalankan

```bash
npm ci
npm run dev     # pengembangan
npm run build   # build produksi ke dist/
npm run mock    # mock API lokal
```

## Versioning & Release

Versi aplikasi mengikuti [Semantic Versioning](https://semver.org/lang/id/)
(`MAJOR.MINOR.PATCH`) dan sumber kebenarannya adalah field `version`
di `package.json`. Standar lengkapnya — termasuk kenapa versi awal
adalah `0.1.0` dan bukan `1.0.0` — ada di `VERSIONING.md`.

Versi yang sama tampil di:

- **Footer aplikasi** — navigasi bawah, splash screen, halaman masuk,
  dan profil. Footer membaca versi dari `package.json` saat build
  (`vite.config.js` → `src/version.js` → `src/components/AppFooter.vue`),
  jadi jangan menulis string versi manual di komponen.
- **GitHub** — tag dan GitHub Release `v<version>`
  (contoh: `v0.1.0`), dibuat otomatis oleh workflow
  `.github/workflows/release.yml` saat `package.json` berubah di
  branch `main`, dengan catatan rilis dari `CHANGELOG.md`.

Cara menaikkan versi:

```bash
npm version patch   # perbaikan bug:      0.1.0 -> 0.1.1
npm version minor   # fitur baru:         0.1.1 -> 0.2.0
npm version major   # rilis stabil:       0.9.0 -> 1.0.0
```

Lalu tambahkan entri versi baru di `CHANGELOG.md` dan push ke `main`.
Footer aplikasi dan GitHub Release akan mengikuti versi baru tersebut.
