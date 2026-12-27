# **Flowchart Tuga Tambahan TPP**

[https\://gemini.google.com/app/2fc6736973df7f03](https://gemini.google.com/app/2fc6736973df7f03)

*User prompt: buatkann aku flowchat untuk tugas tambahan, dimana tugas di input dari admin, kemudian admin menentukan OPD mana yang akan mengerjakan, setekah masuk di dashboard opd, kepalabadan menentukan pegawai siapa saja yang mengerjakan berdasarkan bidang pada OPD tersebut, nantinya ketika tugas ini tidak selesai akan dilakukan pemotongan TPP secara berjenjang : 1\. kaban/kadis 15% 2\. sekretaris 10% 3\. kabid 10% 4\. pelaksana 5%*

Response: Berikut rancangan **flowchart** untuk alur penugasan tambahan beserta skema pemotongan TPP secara berjenjang jika tugas tidak selesai.

### **Diagram Alur (Mermaid)**

Kamu bisa langsung menyalin kode di bawah ini ke [Mermaid Live Editor](https://mermaid.live/) atau tools dokumentasi (seperti Notion/GitHub) untuk menghasilkan gambar diagramnya:

flowchart TD  
    A(\[Mulai\]) \--\> B\[Admin menginput Tugas Tambahan\<br/\>& batas waktu\]  
    B \--\> C\[Admin menentukan OPD tujuan\]  
    C \--\> D\[Tugas masuk ke Dashboard OPD\]  
    D \--\> E\[Kepala Badan / Kadis memilih pegawai\<br/\>berdasarkan Bidang terkait\]  
    E \--\> F\[Pelaksanaan Tugas Tambahan oleh Pegawai\]  
    F \--\> G{Apakah tugas selesai\<br/\>tepat waktu?}  
      
    G \-- Ya \--\> H\[Status: Selesai\<br/\>TPP tidak dipotong\]  
    H \--\> Z(\[Selesai\])  
      
    G \-- Tidak \--\> I\[Status: Tidak Selesai\<br/\>Terjadi Pemotongan TPP Berjenjang\]  
    I \--\> J\[1. Kaban / Kadis: Potong 15%\]  
    J \--\> K\[2. Sekretaris: Potong 10%\]  
    K \--\> L\[3. Kabid: Potong 10%\]  
    L \--\> M\[4. Pelaksana: Potong 5%\]  
    M \--\> N\[Rekapitulasi & Laporan\<br/\>Pemotongan TPP\]  
    N \--\> Z

### **Tahapan Proses**

**1Input Tugas oleh Admin**

Admin membuat entri **Tugas Tambahan** baru di dalam sistem lengkap dengan detail pekerjaan dan tenggat waktu (*deadline*).

**2Penentuan OPD Tujuan**

Admin memilih **OPD** mana yang bertanggung jawab untuk melaksanakan tugas tambahan tersebut.

**3Masuk ke Dashboard OPD**

Sistem secara otomatis meneruskan dan menampilkan tugas tersebut pada **Dashboard OPD** yang ditunjuk.

**4Disposisi oleh Kepala Badan / Kadis**

Kepala Badan/Kadis meninjau tugas yang masuk, lalu menentukan **pegawai mana saja** yang akan mengerjakan berdasarkan **bidang** terkait di OPD tersebut.

**5Pelaksanaan & Evaluasi Status**

Pegawai yang ditunjuk mengerjakan tugas hingga batas waktu yang ditentukan. Setelah melewati batas waktu, sistem memverifikasi apakah tugas berstatus **Selesai** atau **Tidak Selesai**.

**6Tindak Lanjut (Selesai vs. Pemotongan TPP)**

* **Jika Selesai:** Tugas ditutup dengan status tuntas dan TPP dibayarkan penuh tanpa potongan.  
* **Jika Tidak Selesai:** Sistem memberlakukan **pemotongan TPP secara berjenjang** sesuai tabel di bawah.

### **Skema Pemotongan TPP Berjenjang (Jika Tugas Tidak Selesai)**

| Urutan | Jabatan | Persentase Potongan TPP |
| :---- | :---- | :---- |
| **1** | **Kaban / Kadis** | 15% |
| **2** | **Sekretaris** | 10% |
| **3** | **Kabid** | 10% |
| **4** | **Pelaksana** | 5% |

---

*User prompt: buatkan form berdasarkan flowchart*

Response: Berikut rancangan **struktur formulir (form)** yang dibagi sesuai peran dan tahapan pada flowchart sebelumnya. Kamu bisa menggunakannya sebagai acuan pembuatan antarmuka aplikasi (UI/UX), Google Form, maupun dokumen fisik.

### **1\. Form Input Tugas Tambahan (Oleh Admin)**

Formulir ini digunakan Admin untuk membuat tugas baru dan mengirimkannya ke OPD tujuan.

| Nama Field | Tipe Input | Wajib | Keterangan / Pilihan |
| :---- | :---- | :---- | :---- |
| **Nomor / Kode Tugas** | Teks (Auto-generate) | Ya | Contoh: TT-2026-001 |
| **Nama / Judul Tugas** | Teks Singkat | Ya | Judul ringkas tugas tambahan |
| **Deskripsi / Uraian Tugas** | Teks Panjang (*Textarea*) | Ya | Detail instruksi, output yang diharapkan, dan catatan |
| **OPD Tujuan** | *Dropdown* | Ya | Daftar seluruh OPD yang terdaftar di sistem |
| **Tanggal Mulai** | Tanggal (*Date Picker*) | Ya | Tanggal tugas mulai diberikan |
| **Tenggat Waktu (*Deadline*)** | Tanggal & Waktu | Ya | Batas akhir penyelesaian tugas |
| **Lampiran Pendukung** | *Upload File* (Opsional) | Tidak | Surat tugas / PDF / dokumen acuan (maks. 5 MB) |
| **Prioritas** | *Radio Button* | Ya | Rendah / Sedang / Tinggi |

### **2\. Form Disposisi Pegawai (Dashboard OPD – Oleh Kaban / Kadis)**

Muncul di Dashboard OPD setelah Admin mengirim tugas. Kepala Badan/Kadis memilih bidang dan pegawai yang akan mengerjakan.

| Nama Field | Tipe Input | Wajib | Keterangan / Pilihan |
| :---- | :---- | :---- | :---- |
| **ID & Judul Tugas** | *Read-only* | Ya | Terisi otomatis dari input Admin |
| **Batas Waktu (*Deadline*)** | *Read-only* | Ya | Terisi otomatis dari input Admin |
| **Bidang Terkait** | *Dropdown* / *Multi-select* | Ya | Pilihan bidang di dalam OPD tersebut |
| **Kepala Bidang (Kabid)** | *Dropdown* | Ya | Terisi/difilter berdasarkan Bidang yang dipilih |
| **Sekretaris** | *Read-only* / *Dropdown* | Ya | Otomatis sesuai struktur OPD (untuk alur berjenjang) |
| **Pelaksana (Pegawai)** | *Multi-select* / *Checkbox* | Ya | Daftar pegawai yang berada di bawah bidang terpilih |
| **Catatan Disposisi** | Teks Panjang (*Textarea*) | Tidak | Arahan tambahan dari Kaban/Kadis |

### **3\. Form Laporan & Verifikasi Penyelesaian (Oleh Pelaksana & Admin/Atasan)**

Digunakan saat pegawai melaporkan hasil kerja dan saat sistem/Admin memvalidasi apakah tugas tuntas atau terkena pemotongan TPP.

| Nama Field | Tipe Input | Wajib | Keterangan / Pilihan |
| :---- | :---- | :---- | :---- |
| **ID Tugas & Nama Pelaksana** | *Read-only* | Ya | Terisi otomatis |
| **Tanggal Selesai Aktual** | Tanggal & Waktu (*Auto*) | Ya | Tercatat otomatis saat laporan dikirim |
| **Status Tugas** | *Radio Button* / Sistem | Ya | Selesai (Tepat Waktu) / Tidak Selesai (Melewati Deadline) |
| **Ringkasan Hasil Kerja** | Teks Panjang (*Textarea*) | Ya | Penjelasan singkat progres atau output |
| **Bukti Dukung** | *Upload File* / Tautan | Ya\* | Foto, dokumen laporan, atau link hasil (*wajib jika Selesai*) |

### **4\. Form Rekap Pemotongan TPP Berjenjang (Otomatis Muncul Jika "Tidak Selesai")**

Jika status tugas **Tidak Selesai**, sistem mengaktifkan formulir/log pemotongan ini secara otomatis untuk keperluan rekapitulasi TPP.

| Nama Field | Tipe Input | Keterangan / Perhitungan |
| :---- | :---- | :---- |
| **ID Tugas & Nama OPD** | *Read-only* | Terisi otomatis |
| **Alasan / Keterangan** | Teks Panjang (*Textarea*) | Diisi catatan alasan tugas tidak selesai |
| **Kaban / Kadis** | *Read-only* (Nama & NIP) | **Potongan TPP: 15%** |
| **Sekretaris** | *Read-only* (Nama & NIP) | **Potongan TPP: 10%** |
| **Kabid** | *Read-only* (Nama & NIP) | **Potongan TPP: 10%** |
| **Pelaksana** | *Read-only* (Daftar Nama & NIP) | **Potongan TPP: 5%** (per pegawai yang ditunjuk) |
| **Status Verifikasi Pemotongan** | *Dropdown* | Menunggu Validasi / Disetujui / Dibatalkan (Ada Dispensasi) |

---

