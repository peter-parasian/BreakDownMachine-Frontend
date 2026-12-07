# BreakDownMachine — Industrial Maintenance OS (UI/UX Documentation)

**BreakDownMachine** adalah aplikasi web operasional industri berbasis **Svelte 5 (Runes)** dan **Bootstrap 5.3** yang dirancang untuk mengelola siklus hidup pelaporan kerusakan mesin, penjadwalan perbaikan, analisis keselamatan kerja digital (*Kiken Yochi Training* / KYT), hingga pemantauan performa pemeliharaan secara *real-time*.

Dokumen ini menjelaskan filosofi desain, arsitektur antarmuka (UI), serta alur pengalaman pengguna (UX) yang diterapkan di seluruh sistem.

---

## 1. Filosofi Desain & Identitas Visual (UI System)

Antarmuka BreakDownMachine mengusung konsep **Industrial Minimalist & High-Legibility** yang dioptimalkan untuk penggunaan harian di lantai pabrik maupun ruang kendali manajemen.

### Palet Warna & Dukungan Tema Ganda (Light & Dark Mode)
Sistem menggunakan CSS Custom Properties yang terintegrasi langsung dengan atribut `data-bs-theme` milik Bootstrap 5.3. Pengguna dapat beralih tema kapan saja melalui *Segmented Theme Toggle* pada bilah atas atau halaman autentikasi, dengan preferensi yang tersimpan otomatis di `localStorage`.

* **Warna Utama (Primary):** Biru Industri (`#1d4ed8` pada *Light Mode*, `#3b82f6` pada *Dark Mode*) untuk elemen interaktif utama dan penanda fokus.
* **Latar Belakang (Surface):** Putih bersih (`#ffffff`) dengan kanvas sekunder abu-abu lembut (`#f6f7f9`) pada *Light Mode*, serta *Deep Slate* (`#111827` / `#0b0f19`) pada *Dark Mode* untuk mengurangi kelelahan mata di ruangan minim cahaya.
* **Warna Semantik Status Mesin:**
  * **Operasional:** Hijau (`success-subtle`) — Mesin berjalan normal.
  * **Rusak:** Merah (`danger-subtle`) — Mesin berhenti/bermasalah.
  * **Pending / Pemeriksaan / Perbaikan:** Kuning/Amber (`warning-subtle`) — Dalam antrean atau proses penanganan.

### Tipografi & Keterbacaan Data
* **Font Utama:** `Inter` (sans-serif) dengan optimasi *anti-aliasing* (`-webkit-font-smoothing: antialiased`) dan skala dasar `14px` (`0.875rem`) untuk kepadatan informasi yang nyaman.
* **Tabular Figures (`.tnum`):** Diterapkan pada seluruh angka statistik, tanggal, jam, ID, nomor telepon, dan paginasi agar kolom angka sejajar secara vertikal dan mudah dipindai (*scannable*).

---

## 2. Arsitektur Tata Letak (Application Shell)

Aplikasi dibagi menjadi dua zona pengalaman utama: **Halaman Autentikasi** dan **Workspace Terproteksi**.

### A. Halaman Autentikasi (`/login` & `/register`)
Menggunakan tata letak **Split-Screen (2 Kolom)**:
1. **Panel Branding (`AuthBrandPanel`):** Terlihat pada layar desktop (`lg` ke atas), menampilkan proposisi nilai sistem (pelacakan MTTR, KYT digital) pada halaman Login, serta panduan 3 langkah alur aktivasi akun pada halaman Registrasi.
2. **Panel Formulir:** Berfokus pada input dengan validasi *real-time* per kolom, tombol pengintip kata sandi (*show/hide password*), serta penyesuaian kolom dinamis berdasarkan peran (misalnya: kolom *Lini Produksi* hanya muncul jika peran *Leader Production* dipilih).

### B. Workspace Utama (`(app)/+layout.svelte`)
* **Sidebar Navigasi Responsif (`Sidebar.svelte`):**
  * Lebar tetap `248px` (*sticky* di desktop) dan otomatis berubah menjadi laci geser (*Offcanvas*) pada perangkat tablet/mobile.
  * **Pengingat Keselamatan (Safety Banner):** Kotak peringatan permanen *"Gunakan APD lengkap!"* di bagian atas menu sebagai pengingat standar K3 industri.
  * **Navigasi Adaptif Berbasis Peran:** Menu yang ditampilkan disesuaikan secara otomatis dengan hak akses pengguna yang sedang masuk, dilengkapi lencana penghitung (*counter badge*) untuk notifikasi belum dibaca atau pengguna yang menunggu verifikasi.
  * **Kartu Profil Pengguna:** Tersemat di bagian bawah sidebar menampilkan inisial avatar, nama lengkap, label peran, dan tombol keluar cepat.
* **Top Header (`app-header`):**
  * Menyediakan tombol pembuka menu mobile, **Breadcrumb** dinamis untuk orientasi lokasi halaman, pintasan lonceng notifikasi dengan indikator jumlah pesan baru, serta pengalih tema Terang/Gelap.
* **Kanvas Konten (`app-container`):**
  * Dibatasi lebar maksimum `1320px` agar proporsional di layar lebar (*ultrawide*), diawali dengan komponen `PageHeader` yang konsisten untuk judul halaman dan tombol aksi utama.

---

## 3. Alur Kerja Berbasis Peran (Role-Based UX)

Pengalaman pengguna dirancang mengikuti alur kerja berjenjang (*end-to-end approval workflow*) antar divisi di pabrik:

```text
[Leader Production] ──(1. Lapor Kerusakan)──► [Manager Production]
                                                      │
                                          (2. Jadwalkan Perbaikan)
                                                      ▼
[Manager Maintenance] ◄──(3. Buat Form KYT)── [Leader Maintenance]
         │                                            │
 (4. Setujui KYT)                                     │
         └──────────► (5. Selesaikan Perbaikan) ──────┘
```

1. **SuperAdmin & Admin (Administrasi Data Master)**
   * **Unit Bisnis, Lini Produksi, & Mesin:** Menggunakan pola tata letak *Split Master-Detail* (form tambah di kolom kiri 4-grid, tabel daftar beserta pencarian dan filter di kolom kanan 8-grid) untuk efisiensi input data berulang.
   * **Manajemen & Verifikasi Pengguna (Khusus SuperAdmin):** Menyediakan fitur *one-click verification* untuk menyetujui pendaftar baru, serta modal pengelolaan peran (termasuk pendaftaran data *Teknisi* non-login untuk kebutuhan penugasan KYT).
2. **Leader Production (`/production/report`)**
   * Fokus pada kecepatan pelaporan: hanya menampilkan daftar mesin berstatus **Operasional** agar tidak terjadi laporan ganda.
   * Dilengkapi panel **Prosedur Keselamatan** di sisi kanan yang mengingatkan operator untuk menekan tombol *Emergency Stop (ON)* sebelum melapor.
3. **Manager Production (`/production/repair-schedules`)**
   * Meninjau laporan kerusakan masuk. Dapat menjadwalkan tanggal dan rencana perbaikan melalui modal, atau menolak laporan disertai alasan wajib (`RejectReasonModal`).
   * Jika jadwal ditolak oleh tim Maintenance, kartu status akan menampilkan lencana peringatan *"Jadwal ditolak · jadwalkan ulang"*.
4. **Leader Maintenance (`/maintenance/pending-approvals` & `/maintenance/completed-repairs`)**
   * **Persetujuan Jadwal & Form KYT (`KytFormModal`):** Sebelum memulai perbaikan, Leader wajib mengisi dokumen analisis keselamatan kerja (KYT) yang mencakup: pemilihan teknisi pelaksana, analisis masalah & tindakan, matriks **Potensi Bahaya** berbasis *check-chip* interaktif (*bitwise flags*), serta detail **Proses, Prediksi Bahaya, dan Pengendalian** untuk 3 tahap kerja (*Persiapan, Pelaksanaan, Konfirmasi*).
   * **Penyelesaian Perbaikan:** Setelah KYT disetujui dan pekerjaan fisik rampung, Leader menandai perbaikan selesai untuk mengembalikan status mesin menjadi **Operasional**.
5. **Manager Maintenance (`/maintenance/kyt-reviews` & `/dashboard`)**
   * **Review KYT (`ReviewKytModal`):** Menampilkan seluruh detail KYT dalam format *read-only* yang terstruktur rapi untuk disetujui atau ditolak dengan catatan revisi.
   * **Ekspor Laporan:** Memiliki akses eksklusif tombol **Export** pada Dashboard untuk mengunduh laporan pemeliharaan berformat Excel (`.xlsx`) berdasarkan rentang tanggal.

---

## 4. Analitik & Visualisasi Data (`/dashboard`)

Halaman Dashboard menyajikan ringkasan performa pemeliharaan yang responsif terhadap filter periode waktu (*Hari Ini, 7 Hari Terakhir, 1 Bulan, 6 Bulan, 1 Tahun*):

* **4 Kartu KPI Utama:** Menampilkan *Total Mesin*, *Operasional*, *Rusak / Pending*, dan *Dalam Perbaikan* dengan ikon berkode warna.
* **5 Grafik Interaktif (Chart.js):**
  1. **Status Mesin (Doughnut Chart):** Proporsi kondisi seluruh aset mesin saat ini.
  2. **Tren Kerusakan (Area Line Chart):** Grafik fluktuasi kerusakan berdasarkan granularitas waktu (per jam, hari, atau bulan).
  3. **Kerusakan per Lini (Horizontal Bar Chart):** Mengidentifikasi lini produksi dengan frekuensi kerusakan tertinggi (dilengkapi filter *Top 5 / 10 / 20*).
  4. **Total Waktu Perbaikan / MTTR Total (Horizontal Bar Chart):** Mengukur durasi dari laporan masuk hingga perbaikan selesai.
  5. **Waktu Pengerjaan Teknisi (Horizontal Bar Chart):** Mengukur durasi efektif pengerjaan sejak KYT disetujui hingga selesai.

---

## 5. Pola Interaksi & Umpan Balik (Micro-UX)

Untuk memastikan pengguna selalu mendapatkan kejelasan status sistem tanpa gangguan:

* **Sinkronisasi Real-Time Lintas Tab (`sync.svelte.ts`):** Menggunakan `BroadcastChannel` dan `localStorage` event, perubahan data pada satu tab browser akan langsung memperbarui tabel di tab lain secara senyap (*silent reload*), dan otomatis menjeda pembaruan saat pengguna sedang mengisi formulir atau membuka modal agar input tidak terganggu.
* **Sistem Notifikasi & Toast Mengambang (`NotificationToasts.svelte`):**
  * Melakukan *polling* cerdas setiap 10 detik (otomatis berhenti saat tab tidak aktif/tersembunyi untuk menghemat sumber daya).
  * Notifikasi baru muncul sebagai *Toast* di pojok kanan bawah dengan bilah progres hitung mundur (20 detik). Mengklik toast akan menandai notifikasi sebagai telah dibaca dan mengarahkan pengguna langsung ke halaman terkait.
* **State Tersinkronisasi pada URL (`queryParams.ts`):** Kata kunci pencarian (*debounced* 300ms), filter status, periode dashboard, serta posisi halaman paginasi disimpan di parameter URL, sehingga tampilan tetap terjaga saat halaman dimuat ulang (*refresh*) atau dibagikan.
* **Konfirmasi & Umpan Balik Aksi:** Menggunakan dialog konfirmasi **SweetAlert2** untuk mencegah penghapusan data yang tidak disengaja serta memberikan umpan balik sukses/gagal yang jelas pada setiap transaksi.

---

## 6. Struktur Proyek Terkait UI/UX

```text
src/
├── app.css                          # Design tokens, tema Light/Dark, & gaya komponen kustom
├── app.html                         # Kerangka HTML dasar & pemuatan font Inter
├── lib/
│   ├── components/
│   │   ├── shell/                   # Kerangka utama (Sidebar, NotificationToasts)
│   │   └── ui/                      # Komponen UI reusable (PageHeader, Pagination, ThemeToggle, RejectReasonModal)
│   ├── features/                    # Modal & komponen spesifik domain (Admin, Auth, Dashboard, Maintenance, Production)
│   ├── state/                       # Manajemen state reaktif Svelte 5 (auth, theme, notifications, sync, resource)
│   └── utils/                       # Helper format tanggal WIB, label peran, validasi form, & sinkronisasi URL
└── routes/
    ├── (app)/                       # Rute terproteksi dengan tata letak aplikasi utama
    ├── login/ & register/           # Rute publik autentikasi dengan tata letak split-screen
    └── +error.svelte                # Halaman penanganan error yang ramah pengguna
```