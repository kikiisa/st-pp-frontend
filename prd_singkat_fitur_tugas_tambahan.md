# Product Requirements Document (PRD)
**Nama Fitur:** Alur Disposisi, Penugasan & Pelaporan Tugas Tambahan  
**Sistem:** e-Kinerja Terpadu (OPD Dinas Pendidikan)  
**Versi:** 1.0 (Draft)  

---

## 1. Latar Belakang & Tujuan
Dalam pengelolaan kinerja pegawai, terdapat tugas-tugas tambahan di luar rutinitas utama yang memerlukan koordinasi lintas jenjang (Kepala Dinas → Kepala Bidang → Pelaksana). Fitur ini bertujuan untuk:
- Mendigitalisasi alur disposisi tugas tambahan secara terstruktur.
- Memudahkan Kepala Bidang memilih tim pelaksana secara cepat dan akurat.
- Memastikan setiap tugas yang selesai memiliki bukti dukung (*evidence*) yang valid dan terdokumentasi.

## 2. Pengguna & Peran (User Roles)
| Peran | Eselon / Kategori | Tanggung Jawab Utama |
| :--- | :--- | :--- |
| **Kepala Dinas (Kadis)** | Eselon II.b | Menerima tugas tambahan dan melakukan disposisi ke Sekretaris / Kabid terkait. |
| **Kepala Bidang (Kabid)** | Eselon III.b | Menerima disposisi dan menunjuk tim pelaksana menggunakan fitur pencarian. |
| **Pelaksana** | Eselon IV / JF / Pelaksana | Mengerjakan tugas, mengisi ringkasan laporan, dan mengunggah bukti *evidence*. |

## 3. Alur & Kebutuhan Fungsional

### A. Skenario 1: Disposisi Kepala Dinas
- Menampilkan detail tugas (kode, judul, ringkasan, OPD, bidang, prioritas, tanggal mulai, dan tenggat waktu).
- Menyediakan **Checklist Disposisi** untuk memilih penerima (Sekretaris dan/atau Eselon III.b / Kabid).
- Menyediakan kolom catatan instruksi opsional dari Kadis.
- Tombol **"Terima & Teruskan Disposisi"** akan mengunci langkah awal dan membuka akses ke akun Kabid yang dipilih.

### B. Skenario 2: Penugasan Tim oleh Kepala Bidang
- **Validasi Akses:** Panel Kabid hanya aktif apabila Kadis telah mendisposisikan tugas ke bidang terkait.
- Menampilkan catatan instruksi dari Kadis.
- **Searchable Multi-Select:** Pencarian pegawai *real-time* berdasarkan nama, NIP, jabatan, atau kode eselon (mengacu pada referensi *Tarif Tugas Tambahan per Eselon*).
- Menampilkan daftar pegawai terpilih dalam bentuk *chips/tag* yang mudah dihapus.
- Otomatis memperbarui jumlah pelaksana (`jumlahPelaksana` & `daftarPelaksana`).

### C. Skenario 3: Penyelesaian & Upload Bukti Evidence
- Menampilkan alur status (*stepper*): Disposisi Kadis → Penunjukan Tim → Laporan Akhir.
- Menampilkan tabel daftar pelaksana beserta status pengerjaan (`Proses` / `Selesai`).
- **Form Penyelesaian Laporan:**
  - Kolom catatan/ringkasan hasil pekerjaan.
  - **Upload Bukti Evidence (Wajib):** Mendukung *drag & drop* maupun pemilihan file biasa (*multiple files*).
  - **Validasi File:** Format yang diizinkan hanya **PDF, DOCX, JPG, JPEG, PNG, WEBP** dengan batas ukuran maksimal **5 MB per file**.
  - **Pratinjau:** Menampilkan ikon dokumen atau *thumbnail* untuk file gambar, serta tombol hapus sebelum dikirim.
- Setelah dikirim, status tugas berubah menjadi `selesai` dan ringkasan beserta daftar *evidence* ditampilkan dalam mode *read-only* (dengan opsi pembatalan jika diperlukan revisi).

## 4. Struktur Data Utama (Payload JSON)
- `id`, `kode`, `judul`, `ringkasan`, `opd`, `bidang`, `prioritas`, `tanggalMulai`, `tenggatWaktu`
- `status`: `"belum_selesai"` | `"selesai"`
- `disposisi`: `{ diterimaKadis: boolean, penerima: string[], catatan: string }`
- `jumlahPelaksana`: `number`
- `daftarPelaksana`: `Array<{ id: string, nama: string }>`
- `laporan`: `{ catatan: string, waktuSelesai: ISOString, evidence: Array<{ namaFile, tipeFile, ukuran }> } | null`

## 5. Kriteria Keberhasilan (Acceptance Criteria)
1. Kadis tidak dapat meneruskan disposisi jika belum mencentang minimal 1 pejabat penerima.
2. Kabid dapat mencari, menambah, dan menghapus lebih dari 1 pegawai secara dinamis tanpa memuat ulang halaman.
3. Pelaksana tidak dapat menandai tugas sebagai **Selesai** sebelum mengunggah minimal 1 file *evidence* yang lolos validasi format dan ukuran.
4. Seluruh perubahan status dan data langsung tercermin pada *payload* JSON secara *real-time*.