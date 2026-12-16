# PRD: DompetKu — Aplikasi PWA Pencatat Keuangan Keluarga

> Dokumen ini disusun oleh **ZettBOT by Zettbos** sebagai Blueprint resmi (Zona Atas) sekaligus Single Source of Truth / Master Context (Zona Bawah) untuk projek **DompetKu**.

---

# ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)

## 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** **DompetKu**
- **Jenis Aplikasi:** Progressive Web App (PWA) — dapat di-install ke layar utama HP (Android/iOS) seperti aplikasi native dan diakses nyaman melalui browser Laptop/PC.
- **Masalah yang Diselesaikan:**
  Pencatatan keuangan rumah tangga/keluarga sering tercecer antara uang tunai, rekening bank, dan e-wallet, sulit dipantau bersama pasangan/keluarga secara real-time, serta rentan selisih angka saat menyetor tabungan, membayar DP, atau mencicil tagihan bulanan. **DompetKu** menyatukan pencatatan transaksi, multi-dompet, kalkulator terintegrasi, pelacak tabungan & dana darurat, serta manajemen cicilan otomatis dalam satu aplikasi cepat yang seluruh datanya tersimpan aman dan transparan di Google Sheets milik pengguna.

## 2. Peran Pengguna (Multi-Profil Keluarga)
- **Mode Akses:** Tanpa PIN login (sesuai permintaan pengguna untuk kecepatan akses), langsung masuk ke aplikasi dengan **Profil Pencatat Aktif** yang dapat diganti satu klik dari header (`Hi, [Nama]`).
- **Peran / Profil Pencatat:**
  - Mendukung beberapa profil anggota keluarga (contoh bawaan: `Ayah`, `Ibu` — dapat ditambah, diubah namanya, atau dipilih langsung di header).
  - Setiap catatan transaksi, transfer antar dompet, setoran tabungan, dan pembayaran cicilan otomatis merekam **nama profil pencatat** agar transparan.
- **Catatan Transparansi Keamanan (Integritas Sistem):**
  - Karena aplikasi online di Vercel tanpa kunci PIN, siapa pun yang memiliki tautan URL Vercel berpotensi membuka data.
  - Sebagai proteksi lapis dasar yang aman: URL Web App Google Apps Script dan `API_KEY` rahasia **tidak ditulis langsung di kode GitHub**, melainkan disimpan di Environment Variable Vercel (`VITE_GAS_API_URL`, `VITE_GAS_API_KEY`) serta `ScriptProperties` di Google Apps Script. Apabila di kemudian hari ingin menambahkan PIN pengaman bersama, fitur dapat ditambahkan kapan saja melalui alur revisi.

## 3. Arsitektur & Lingkungan Kerja
Menggunakan arsitektur **Modular Hybrid (Decoupled Frontend + GAS REST Backend)**:
- **Frontend (Vercel via GitHub):**
  - **React + Vite + TypeScript + Tailwind CSS + React Router DOM** (5 halaman terpisah dengan URL routing murni + `vercel.json` SPA rewrite).
  - **PWA Engine:** `manifest.webmanifest`, Service Worker untuk caching shell/aset agar instan saat dibuka dari Home Screen HP, serta meta mobile-app iOS/Android.
  - **Client-Side In-Memory Caching:** Data tiap halaman disimpan di state cache memori klien agar perpindahan antar 5 halaman terasa instan (0 detik loading ulang). Dilengkapi tombol **Refresh Data** manual di header, dan cache otomatis disinkronkan ulang saat terjadi transaksi/perubahan data.
- **Backend (Google Apps Script):**
  - `backend/code.gs` — Controller REST API (`doGet` & `doPost`), validasi API Key opsional, `LockService` anti-tabrakan multi-user, pemetaan kolom berbasis indeks (`COL`), server-side search/filter/pagination, serta generator ID sekuensial (`MAX + 1`).
  - `backend/setup.gs` — Inisialisasi **Safe Migration** (idempoten & non-destruktif): membuat tab sheet tanpa karakter underscore (`_`), sinkronisasi kolom baru di paling kanan tanpa menghapus data lama, serta pengisian data awal bawaan (profil, dompet, kategori) hanya jika sheet masih kosong.
  - **Solusi Teknis CORS Apps Script:** Request `POST` dari frontend Vercel dikirim menggunakan `Content-Type: text/plain;charset=utf-8` berisi JSON string agar tidak terblokir CORS preflight redirect milik Google Apps Script.
- **Database:** **Google Sheets** (6 tab sheet terstruktur tanpa underscore).

## 4. Alur Kerja Aplikasi (User Flow)
1. **Buka Aplikasi (Beranda `/`):**
   - Memuat ringkasan dashboard (atau langsung dari cache memori jika sudah dimuat).
   - Menampilkan sapaan `Hi, [Profil Aktif]` dengan tombol ganti profil cepat & tombol Refresh.
   - Menampilkan Kartu Saldo Utama (Total Saldo gabungan Multi-Dompet), rincian tiap dompet, kartu Pemasukan & Pengeluaran bulan berjalan, Grafik Tren Bulanan + Ring Progress, Ringkasan Tabungan & Dana Darurat, serta daftar Cicilan yang mendekati jatuh tempo.
2. **Catat, Edit, Hapus & Transfer di Transaksi (`/transaksi`):**
   - Pengguna dapat menambah **Pemasukan**, **Pengeluaran**, atau **Transfer Antar Dompet**.
   - Pengguna dapat memfilter transaksi berdasarkan bulan, jenis, kategori, dompet, pencatat, atau pencarian kata kunci (diproses murni di backend dengan pagination `Load More` / halaman).
   - Pengguna dapat mengelola kategori sendiri (tambah/edit/hapus kategori kustom) dan mengunduh laporan transaksi ke **CSV/Excel**.
3. **Hitung & Kirim Nominal di Kalkulator (`/kalkulator`):**
   - Pengguna menghitung dengan tombol `+ - × ÷ % = AC ⌫`.
   - Klik tombol **"Gunakan Nominal"** → pilih tujuan (**Catat Transaksi**, **Setor Tabungan**, atau **Buat Cicilan**) → otomatis berpindah halaman dan mengisi kolom nominal dengan hasil hitungan.
4. **Kelola & Setor Tabungan & Dana Darurat (`/tabungan`):**
   - Membuat target baru (jenis `Tabungan` atau `Dana Darurat`) lengkap dengan nominal target.
   - Klik **+ Setor** pada kartu target → pilih dompet sumber & nominal → otomatis menambah nilai `Terkumpul`, menghitung ulang `Progress %`, mengubah status ke `Tercapai` jika ≥ 100%, sekaligus mencatat transaksi pengeluaran kategori `Tabungan` / `Dana Darurat` sehingga saldo dompet sumber langsung terpotong akurat.
5. **Kelola & Bayar Cicilan (`/cicilan`):**
   - Membuat cicilan baru: isi Nama Cicilan, Total Harga, DP, Tenor (bulan), Tanggal Jatuh Tempo, dan Dompet Sumber DP.
   - Sistem otomatis menghitung `Cicilan/Bulan = Math.round((TotalHarga - DP) / Tenor)`.
   - Jika `DP > 0`, sistem otomatis mencatat DP sebagai `Pengeluaran` kategori `DP Cicilan` dan memotong saldo dompet sumber.
   - Klik tombol **Bayar** pada kartu cicilan → pilih dompet sumber (default tersimpan) → otomatis mencatat `Pengeluaran` kategori `Cicilan`, memotong saldo dompet, menambah counter angsuran, memajukan tanggal jatuh tempo +1 bulan, memperbarui `Progress %`, dan mengubah status otomatis menjadi **`LUNAS`** saat angsuran selesai.

## 5. Desain Basis Data (Google Sheets — Tanpa Underscore `_`)

### Tab 1: `Profil`
| Indeks | Kolom | Tipe Data | Contoh Isi |
| :---: | :--- | :--- | :--- |
| 0 | ID | String | `PRF-202612-001` |
| 1 | Nama | String | `Ayah` |
| 2 | WarnaAvatar | String | `#8B5CF6` |
| 3 | Peran | String | `Kepala Keluarga` |
| 4 | Status | String | `Aktif` |
| 5 | DibuatPada | ISO DateTime | `2026-12-16T10:00:00Z` |

### Tab 2: `Dompet`
| Indeks | Kolom | Tipe Data | Contoh Isi |
| :---: | :--- | :--- | :--- |
| 0 | ID | String | `DMP-202612-001` |
| 1 | NamaDompet | String | `Rekening Bank` |
| 2 | Jenis | String | `Bank` (`Tunai` / `Bank` / `E-Wallet`) |
| 3 | SaldoAwal | Number | `5000000` |
| 4 | SaldoSaatIni | Number | `4750000` |
| 5 | WarnaAksen | String | `#7C3AED` |
| 6 | Status | String | `Aktif` |
| 7 | DibuatPada | ISO DateTime | `2026-12-16T10:00:00Z` |

### Tab 3: `Kategori`
| Indeks | Kolom | Tipe Data | Contoh Isi |
| :---: | :--- | :--- | :--- |
| 0 | ID | String | `KAT-202612-001` |
| 1 | NamaKategori | String | `Makan & Minum` |
| 2 | Jenis | String | `Pengeluaran` (`Pemasukan` / `Pengeluaran`) |
| 3 | Ikon | String | `utensils` |
| 4 | Warna | String | `#F43F5E` |
| 5 | Bawaan | String | `Ya` (`Ya` / `Tidak`) |
| 6 | Status | String | `Aktif` |

### Tab 4: `Transaksi`
| Indeks | Kolom | Tipe Data | Contoh Isi |
| :---: | :--- | :--- | :--- |
| 0 | ID | String | `TRX-202612-001` |
| 1 | Tanggal | String (`YYYY-MM-DD`) | `2026-12-16` |
| 2 | Jenis | String | `Pengeluaran` (`Pemasukan` / `Pengeluaran` / `Transfer`) |
| 3 | Kategori | String | `Makan & Minum` |
| 4 | DompetId | String | `DMP-202612-001` |
| 5 | DompetTujuanId | String | `` (terisi ID dompet tujuan jika `Jenis = Transfer`) |
| 6 | Nominal | Number | `75000` |
| 7 | Catatan | String | `Belanja makan siang` |
| 8 | ProfilNama | String | `Ibu` |
| 9 | SumberRef | String | `` (atau `TAB-...` / `CCL-...` untuk jejak integrasi) |
| 10 | DibuatPada | ISO DateTime | `2026-12-16T12:15:00Z` |

### Tab 5: `Tabungan`
| Indeks | Kolom | Tipe Data | Contoh Isi |
| :---: | :--- | :--- | :--- |
| 0 | ID | String | `TAB-202612-001` |
| 1 | NamaTarget | String | `Dana Darurat Keluarga` |
| 2 | Jenis | String | `Dana Darurat` (`Tabungan` / `Dana Darurat`) |
| 3 | TargetNominal | Number | `30000000` |
| 4 | Terkumpul | Number | `12500000` |
| 5 | Catatan | String | `Target 6x pengeluaran bulanan` |
| 6 | Status | String | `Aktif` (`Aktif` / `Tercapai`) |
| 7 | DibuatPada | ISO DateTime | `2026-12-16T10:00:00Z` |

### Tab 6: `Cicilan`
| Indeks | Kolom | Tipe Data | Contoh Isi |
| :---: | :--- | :--- | :--- |
| 0 | ID | String | `CCL-202612-001` |
| 1 | NamaCicilan | String | `Motor Harian` |
| 2 | TotalHarga | Number | `24000000` |
| 3 | DP | Number | `4000000` |
| 4 | Tenor | Number (bulan) | `20` |
| 5 | CicilanPerBulan | Number | `1000000` |
| 6 | SudahBayarBulan | Number | `3` |
| 7 | TotalTerbayar | Number | `7000000` (termasuk DP + angsuran terbayar) |
| 8 | TanggalJatuhTempo | String (`YYYY-MM-DD`) | `2027-01-10` |
| 9 | DompetDefaultId | String | `DMP-202612-001` |
| 10 | Status | String | `Berjalan` (`Berjalan` / `LUNAS`) |
| 11 | DibuatPada | ISO DateTime | `2026-12-16T10:00:00Z` |

## 6. Aturan Validasi & Logika Khusus
1. **Penomoran Unik Otomatis (`PREFIX-YYYYMM-XXX`):**
   - Dihitung murni di backend dengan memindai angka urut tertinggi (`MAX + 1`) pada periode `YYYYMM` berjalan + diproteksi `LockService.getScriptLock()`, sehingga aman dari duplikasi meskipun ada baris dihapus atau 2 anggota keluarga menyimpan bersamaan.
2. **Konsistensi Saldo Multi-Dompet (Zero Drift):**
   - Setiap kali terjadi tambah/edit/hapus transaksi, transfer, setor tabungan, buat cicilan (ber-DP), atau bayar cicilan, backend menghitung ulang `SaldoSaatIni` tiap dompet secara deterministik:
     `SaldoSaatIni = SaldoAwal + Σ(Pemasukan dompet) - Σ(Pengeluaran dompet) + Σ(Transfer masuk ke dompet) - Σ(Transfer keluar dari dompet)`
   - Hasil perhitungan disimpan kembali ke kolom `SaldoSaatIni` di tab `Dompet` agar mudah dilihat langsung di Google Sheets dan 100% konsisten dengan riwayat transaksi.
3. **Logika Setor Tabungan & Dana Darurat:**
   - Setoran wajib memilih dompet sumber dan nominal `> 0`.
   - Backend secara atomik (dalam 1 lock): menambah `Tabungan.Terkumpul`, memperbarui status menjadi `Tercapai` jika `Terkumpul >= TargetNominal`, serta menambahkan baris di `Transaksi` (`Jenis = Pengeluaran`, `Kategori = Tabungan` atau `Dana Darurat`, `SumberRef = TAB-...`) sehingga saldo dompet sumber otomatis terpotong.
   - Progress: `min(100, round((Terkumpul / TargetNominal) * 100))`%.
4. **Logika Cicilan & Pembayaran:**
   - Validasi input: `TotalHarga > 0`, `0 <= DP < TotalHarga`, `Tenor >= 1`.
   - Formula: `CicilanPerBulan = Math.round((TotalHarga - DP) / Tenor)`.
   - Saat cicilan dibuat: jika `DP > 0`, otomatis catat transaksi `Pengeluaran` kategori `DP Cicilan` pada dompet sumber & potong saldo dompet. `TotalTerbayar` awal diisi sebesar `DP`.
   - Saat tombol **Bayar** ditekan:
     - Jika angsuran terakhir (`SudahBayarBulan + 1 === Tenor`), nominal otomatis disesuaikan dengan sisa (`Math.max(0, TotalHarga - TotalTerbayar)`) agar total terbayar pas 100% tanpa selisih pembulatan.
     - Otomatis menambah baris `Transaksi` (`Jenis = Pengeluaran`, `Kategori = Cicilan`, `SumberRef = CCL-...`) dan memotong saldo dompet.
     - `SudahBayarBulan += 1`, `TotalTerbayar += nominalBayar`, `TanggalJatuhTempo` dimajukan 1 bulan ke depan.
     - Progress: `min(100, round((TotalTerbayar / TotalHarga) * 100))`%.
     - Jika `SudahBayarBulan >= Tenor` atau `TotalTerbayar >= TotalHarga`, status otomatis berubah menjadi **`LUNAS`** dan tombol Bayar dinonaktifkan.
5. **Integrasi Penghapusan Transaksi Terkait (`SumberRef`):**
   - Jika pengguna menghapus transaksi yang berasal dari setoran Tabungan (`TAB-...`), `Tabungan.Terkumpul` otomatis dikurangi kembali agar data tidak pincang.
   - Transaksi berlabel `CCL-...` memberi peringatan jelas saat hendak dihapus agar histori cicilan tetap konsisten.
6. **Validasi Input & Sanitasi:**
   - Nominal wajib angka positif `> 0`. Transfer antar dompet melarang dompet asal dan tujuan yang sama. Semua teks input dibersihkan dari karakter formula injeksi spreadsheet (`=`, `+`, `-`, `@` di awal sel teks).

## 7. Rencana Antarmuka (UI/UX — Referensi Dark Ungu Obsidian)
Mengacu langsung pada referensi visual yang diberikan pengguna dengan standar Human-Crafted Anti-AI:
- **Palet Warna:**
  - Background utama: Deep Obsidian Purple (`#0B0A12`)
  - Permukaan kartu: Elevated Dark Violet (`#161422` & `#1E1B2E`) dengan border halus (`rgba(167, 139, 250, 0.12)`)
  - Kartu Saldo Utama: Gradasi Violet-Magenta khas referensi (`#E040FB` → `#8B5CF6` → `#5B21B6`) dengan efek cahaya lembut & pola geometris halus
  - Aksen primer & tombol aktif: Vibrant Purple (`#7C3AED` / `#8B5CF6`)
  - Semantik keuangan: Emerald (`#10B981`) untuk Pemasukan & LUNAS, Rose (`#F43F5E`) untuk Pengeluaran & Jatuh Tempo mendesak, Amber (`#F59E0B`) untuk pengingat mendekati jatuh tempo.
- **Ikonografi:** 100% ikon SVG vektor seragam dan tajam (`lucide-react`), tanpa emoji berlebihan.
- **Tata Letak Responsif (Mobile Native + Laptop Nyaman):**
  - **Mobile (< 1024px):** Pengalaman penuh layaknya aplikasi native HP, dengan **Bottom Navigation Bar diam di bawah (`fixed bottom-0`)** berisi 5 menu (Beranda, Transaksi, Kalkulator, Tabungan, Cicilan) plus safe-area padding untuk HP layar penuh.
  - **Laptop / Desktop (≥ 1024px):** Navigasi **Sidebar kiri** yang elegan + area konten utama dengan grid 2–3 kolom proporsional agar data tidak melebar kosong dan tidak menumpuk vertikal.
- **5 Halaman Terpisah (URL Routing):**
  1. **`/` (Beranda):** Header `Hi, [Profil]` + Profile Switcher + Refresh; Kartu Saldo Utama gradasi ungu + strip kartu Multi-Dompet (dengan tombol `+ Dompet` & `Transfer`); Grid 2 kolom Pemasukan & Pengeluaran bulan ini; Kartu Grafik Gelombang Statistik Bulanan (SVG smooth curve + selector bulan + circular progress ring seperti referensi); Kartu Ringkasan Tabungan & Dana Darurat; Kartu Cicilan Jatuh Tempo dengan tombol pintas Bayar.
  2. **`/transaksi` (Transaksi):** Search bar + filter bulan/jenis/dompet/kategori (backend pagination); Tombol aksi `+ Transaksi`, `Transfer`, `Kategori`, `Export CSV`; Daftar transaksi rapi multi-baris anti-potong dengan ikon kategori, dompet, nama pencatat, tanggal, nominal, serta aksi Edit & Hapus.
  3. **`/kalkulator` (Kalkulator):** Layar kalkulator modern ramah jempol (`+ - × ÷ % = AC ⌫`), tampilan ekspresi + hasil format Rupiah real-time, serta tombol aksi langsung **"Gunakan ke Transaksi"**, **"Setor Tabungan"**, atau **"Buat Cicilan"**.
  4. **`/tabungan` (Tabungan & Dana Darurat):** Ringkasan total terkumpul & % keseluruhan; Tab filter (`Semua`, `Tabungan`, `Dana Darurat`); Grid kartu target 2 kolom dengan progress ring/bar `%` otomatis, tombol `+ Setor` (otomatis potong dompet), Edit, dan Hapus.
  5. **`/cicilan` (Cicilan):** Ringkasan total sisa cicilan & jumlah cicilan aktif; Kartu detail cicilan (Nama, Total, DP, Tenor `x/y`, Cicilan/bulan otomatis, Jatuh Tempo, Progress `%`, status `Berjalan`/`LUNAS`, tombol **Bayar**, Edit, Hapus).

## 8. Kriteria Pengujian (Checklist Verifikasi Pengguna)
- [ ] `setup.gs` berhasil dijalankan di Google Apps Script dan membuat 6 tab sheet (`Profil`, `Dompet`, `Kategori`, `Transaksi`, `Tabungan`, `Cicilan`) tanpa error dan tanpa underscore.
- [ ] Menjalankan `setup.gs` kedua kalinya tidak menghapus data yang sudah ada (Safe Migration).
- [ ] Deploy GAS sebagai Web App (`Execute as: Me`, `Who has access: Anyone`) menghasilkan URL API yang aktif merespons.
- [ ] Berpindah antar 5 halaman (`/`, `/transaksi`, `/kalkulator`, `/tabungan`, `/cicilan`) berjalan mulus tanpa reload halaman penuh dan memanfaatkan cache memori.
- [ ] Bottom Nav tetap diam di bawah saat scroll di HP, dan tampil rapi dengan Sidebar saat dibuka di Laptop.
- [ ] Menambah transaksi Pemasukan/Pengeluaran/Transfer langsung memperbarui saldo dompet terkait & Total Saldo di Beranda.
- [ ] Menghitung di Kalkulator lalu klik **Gunakan Nominal** langsung mengisi input nominal pada halaman tujuan.
- [ ] Menyetor ke Tabungan/Dana Darurat menambah progress `%` otomatis sekaligus memotong saldo dompet sumber dan muncul di riwayat Transaksi.
- [ ] Membuat Cicilan dengan DP memotong saldo dompet untuk DP dan menghitung cicilan/bulan otomatis `(Total - DP) / Tenor`.
- [ ] Menekan tombol **Bayar** pada Cicilan mencatat pengeluaran otomatis, memotong saldo dompet, menaikkan progress `%`, dan mengubah status menjadi **LUNAS** saat tenor terpenuhi.
- [ ] Fitur Filter, Pencarian, Pagination Transaksi, Tambah Kategori kustom, Ganti Profil Pencatat, dan Export CSV berjalan normal.
- [ ] Aplikasi dapat di-install ke layar utama HP sebagai PWA (`Add to Home Screen`).

---

# ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)

## Status Arsitektur & Lingkungan Aktif
- **Tahap:** Implementasi Selesai (Siap Deploy ke Google Apps Script & Vercel via GitHub)
- **Frontend:** React 18 + Vite 6 + TypeScript + Tailwind CSS + React Router DOM + PWA (`index.html`, `public/manifest.webmanifest`, `public/sw.js`, `public/icon.svg`, `vercel.json`)
- **Backend:** Google Apps Script REST API (`backend/code.gs`, `backend/setup.gs`)
- **Database:** Google Sheets (6 tab tanpa underscore: `Profil`, `Dompet`, `Kategori`, `Transaksi`, `Tabungan`, `Cicilan`)
- **Keamanan & Kredensial:** Environment Variables (`VITE_GAS_API_URL`, `VITE_GAS_API_KEY`) di Vercel + `ScriptProperties` (`API_KEY`) di GAS (tanpa hardcode secret di repo).

## Skema Kolom Database Terkini (Index-Based `COL`)
- **`Profil`:** `ID(0), Nama(1), WarnaAvatar(2), Peran(3), Status(4), DibuatPada(5)`
- **`Dompet`:** `ID(0), NamaDompet(1), Jenis(2), SaldoAwal(3), SaldoSaatIni(4), WarnaAksen(5), Status(6), DibuatPada(7)`
- **`Kategori`:** `ID(0), NamaKategori(1), Jenis(2), Ikon(3), Warna(4), Bawaan(5), Status(6)`
- **`Transaksi`:** `ID(0), Tanggal(1), Jenis(2), Kategori(3), DompetId(4), DompetTujuanId(5), Nominal(6), Catatan(7), ProfilNama(8), SumberRef(9), DibuatPada(10)`
- **`Tabungan`:** `ID(0), NamaTarget(1), Jenis(2), TargetNominal(3), Terkumpul(4), Catatan(5), Status(6), DibuatPada(7)`
- **`Cicilan`:** `ID(0), NamaCicilan(1), TotalHarga(2), DP(3), Tenor(4), CicilanPerBulan(5), SudahBayarBulan(6), TotalTerbayar(7), TanggalJatuhTempo(8), DompetDefaultId(9), Status(10), DibuatPada(11)`

## Logika Bisnis & Formula Hitung Aktif
- **ID Generator:** `PREFIX-YYYYMM-XXX` menggunakan `MAX + 1` per bulan berjalan dengan `LockService.getScriptLock()`.
- **Saldo Dompet:** `SaldoSaatIni = SaldoAwal + Pemasukan - Pengeluaran + TransferMasuk - TransferKeluar` (recalculate deterministik tiap mutasi).
- **Tabungan / Dana Darurat:** Setor otomatis mencatat `Transaksi` (`Pengeluaran`, `SumberRef = TAB-...`) & memotong dompet sumber. `Progress % = min(100, round((Terkumpul / TargetNominal) * 100))`.
- **Cicilan:** `CicilanPerBulan = Math.round((TotalHarga - DP) / Tenor)`. DP > 0 otomatis tercatat sebagai `Pengeluaran` kategori `DP Cicilan`. Tombol Bayar mencatat `Pengeluaran` kategori `Cicilan`, potong dompet, penyesuaian sisa pada angsuran terakhir, `Progress % = min(100, round((TotalTerbayar / TotalHarga) * 100))`, status otomatis `LUNAS` saat selesai.
- **Query & Caching:** Search, filter, pagination transaksi murni di backend (`limit` & `offset`); frontend menyimpan in-memory cache per halaman dengan tombol Refresh manual.

## Log Pembaruan Resmi
- `2026-12-16` — Penyusunan Blueprint awal `prd.md` DompetKu (5 halaman routing, PWA dark ungu obsidian, Multi-Dompet, Multi-Profil Keluarga, Grafik Tren Bulanan, Transfer Antar Dompet, Export CSV, Kategori kustom, integrasi Kalkulator, Tabungan/Dana Darurat & Cicilan otomatis).
- `2026-12-16` — Implementasi penuh v1.0.0: Backend GAS (`backend/setup.gs`, `backend/code.gs`) + Frontend PWA React/Vite/Tailwind dengan 5 halaman routing (`/`, `/transaksi`, `/kalkulator`, `/tabungan`, `/cicilan`), Bottom Nav diam di HP & Sidebar di Laptop, In-Memory Cache, dan panduan deploy (`README.md`).
