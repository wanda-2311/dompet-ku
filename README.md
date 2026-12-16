# DompetKu — PWA Pencatat Keuangan Keluarga

Aplikasi **Progressive Web App (PWA)** pencatat keuangan keluarga bertema **dark ungu obsidian** dengan arsitektur **Frontend React + Vite di Vercel (via GitHub)**, **Backend Google Apps Script**, dan **Database Google Sheets**.

## Fitur Utama (5 Halaman Terpisah)
1. **Beranda (`/`)** — Total Saldo gabungan Multi-Dompet, rincian dompet (Tunai, Bank, E-Wallet), Pemasukan & Pengeluaran bulan berjalan, Grafik Gelombang Tren 6 Bulan + Ring Progress, Progress Tabungan & Dana Darurat, Cicilan Jatuh Tempo, dan Transaksi Terbaru.
2. **Transaksi (`/transaksi`)** — Daftar Pemasukan, Pengeluaran & Transfer Antar Dompet, filter & pencarian langsung di backend (pagination), Edit/Hapus, Kelola Kategori Kustom, serta Export Laporan CSV/Excel.
3. **Kalkulator (`/kalkulator`)** — Operasi `+ - × ÷ %` dengan tombol ramah jempol HP & keyboard laptop, bisa langsung mengirim hasil nominal ke form Transaksi, Setor Tabungan, atau Cicilan.
4. **Tabungan & Dana Darurat (`/tabungan`)** — Target, terkumpul, progress `%` otomatis, dan tombol **Setor** yang otomatis memotong saldo dompet sumber & tercatat di Transaksi.
5. **Cicilan (`/cicilan`)** — Nama cicilan, total, DP (otomatis tercatat sebagai pengeluaran jika > 0), tenor, rumus cicilan/bulan otomatis `(Total - DP) ÷ Tenor`, tanggal jatuh tempo, tombol **Bayar** (otomatis masuk pengeluaran & potong saldo), progress `%`, dan status otomatis **LUNAS**.

---

## Panduan Pemasangan (Step-by-Step)

### Tahap 1: Siapkan Google Sheets & Google Apps Script (Backend)
1. Buat **Google Sheets** baru di Google Drive (beri nama misal: `Database DompetKu`).
2. Klik menu **Extensions → Apps Script**.
3. Di Editor Apps Script:
   - Ganti seluruh isi file `Code.gs` dengan isi file [`backend/code.gs`](./backend/code.gs).
   - Klik tombol **+** di samping *Files* → pilih **Script** → beri nama `setup` (menjadi `setup.gs`), lalu tempel seluruh isi file [`backend/setup.gs`](./backend/setup.gs).
4. Simpan (`Ctrl + S`), pilih fungsi **`setupDompetKu`** di toolbar atas, lalu klik **Run**.
   - Jika diminta izin akses (*Authorization required*), klik **Review permissions → pilih akun Google Anda → Advanced → Go to ... (unsafe) → Allow**.
   - Cek kembali Google Sheets Anda: 6 tab (`Profil`, `Dompet`, `Kategori`, `Transaksi`, `Tabungan`, `Cicilan`) otomatis terbuat lengkap dengan data awal.
5. *(Opsional — Disarankan)* Untuk proteksi kunci API, buka **Project Settings (ikon gerigi)** di Apps Script → bagian **Script Properties** → tambahkan:
   - Property: `API_KEY`
   - Value: buat teks rahasia bebas (contoh: `dompetku-keluarga-2026`).
6. Klik tombol **Deploy → New deployment**:
   - Select type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Klik **Deploy**, lalu salin **Web app URL** (yang berakhiran `/exec`).

### Tahap 2: Deploy Frontend ke Vercel via GitHub
1. Push folder projek ini ke repositori **GitHub** Anda.
2. Buka [vercel.com](https://vercel.com), klik **Add New → Project**, lalu pilih repositori GitHub `DompetKu`.
3. Pada bagian **Environment Variables** sebelum klik Deploy, tambahkan:
   - `VITE_GAS_API_URL` = tempel **Web app URL** dari Tahap 1 (akhiran `/exec`).
   - `VITE_GAS_API_KEY` = isi sama persis dengan `API_KEY` di Script Properties (kosongkan jika tidak memakai API_KEY).
4. Klik **Deploy** dan tunggu ~1 menit hingga selesai.

### Tahap 3: Install sebagai Aplikasi HP (PWA)
- **Android (Chrome):** Buka URL Vercel DompetKu → ketuk menu titik tiga di kanan atas → pilih **Install app / Tambahkan ke layar utama**.
- **iPhone (Safari):** Buka URL Vercel DompetKu → ketuk tombol **Share** (ikon panah ke atas) → pilih **Add to Home Screen / Tambahkan ke Layar Utama**.
