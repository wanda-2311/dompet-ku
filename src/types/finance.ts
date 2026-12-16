export interface Profil {
  id: string;
  nama: string;
  warnaAvatar: string;
  peran: string;
  status: string;
  dibuatPada: string;
}

export interface Dompet {
  id: string;
  namaDompet: string;
  jenis: 'Tunai' | 'Bank' | 'E-Wallet' | string;
  saldoAwal: number;
  saldoSaatIni: number;
  warnaAksen: string;
  status: string;
  dibuatPada: string;
}

export interface Kategori {
  id: string;
  namaKategori: string;
  jenis: 'Pemasukan' | 'Pengeluaran';
  ikon: string;
  warna: string;
  bawaan: string;
  status: string;
}

export type JenisTransaksi = 'Pemasukan' | 'Pengeluaran' | 'Transfer';

export interface Transaksi {
  id: string;
  tanggal: string;
  jenis: JenisTransaksi;
  kategori: string;
  dompetId: string;
  dompetTujuanId: string;
  nominal: number;
  catatan: string;
  profilNama: string;
  sumberRef: string;
  dibuatPada: string;
}

export interface Tabungan {
  id: string;
  namaTarget: string;
  jenis: 'Tabungan' | 'Dana Darurat';
  targetNominal: number;
  terkumpul: number;
  progressPct: number;
  catatan: string;
  status: 'Aktif' | 'Tercapai' | string;
  dibuatPada: string;
}

export interface Cicilan {
  id: string;
  namaCicilan: string;
  totalHarga: number;
  dp: number;
  tenor: number;
  cicilanPerBulan: number;
  sudahBayarBulan: number;
  totalTerbayar: number;
  sisaBayar: number;
  progressPct: number;
  tanggalJatuhTempo: string;
  dompetDefaultId: string;
  status: 'Berjalan' | 'LUNAS' | string;
  dibuatPada: string;
}

export interface MonthlySeriesPoint {
  month: string;
  label: string;
  pemasukan: number;
  pengeluaran: number;
  net: number;
}

export interface DashboardSummary {
  totalSaldo: number;
  pemasukanBulan: number;
  pengeluaranBulan: number;
  netBulan: number;
  monthlySeries: MonthlySeriesPoint[];
  totalTabungan: number;
  totalTargetTabungan: number;
  progressTabunganPct: number;
  totalDanaDarurat: number;
  totalTargetDanaDarurat: number;
  progressDanaDaruratPct: number;
  cicilanJatuhTempo: Cicilan[];
  recentTransaksi: Transaksi[];
}

export interface BootstrapData {
  selectedMonth: string;
  profil: Profil[];
  dompet: Dompet[];
  kategori: Kategori[];
  tabungan: Tabungan[];
  cicilan: Cicilan[];
  dashboard: DashboardSummary;
}

export interface TransaksiFilter {
  month: string;
  jenis: string;
  kategori: string;
  dompetId: string;
  profil: string;
  search: string;
}

export interface TransaksiPaginatedResult {
  items: Transaksi[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  summary: {
    totalPemasukan: number;
    totalPengeluaran: number;
    totalTransfer: number;
  };
}

export interface CalculatorPrefill {
  nominal: number;
  target: 'transaksi' | 'tabungan' | 'cicilan';
  timestamp: number;
}

export interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}
