import { Dompet, Transaksi } from '../types/finance';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const formatted = Math.abs(safe).toLocaleString('id-ID');
  return sign + 'Rp ' + formatted;
}

export function formatCompactRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return sign + 'Rp ' + (abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '') + ' M';
  }
  if (abs >= 1_000_000) {
    return sign + 'Rp ' + (abs / 1_000_000).toFixed(1).replace(/\.0$/, '') + ' jt';
  }
  if (abs >= 1_000) {
    return sign + 'Rp ' + (abs / 1_000).toFixed(0) + ' rb';
  }
  return sign + 'Rp ' + Math.round(abs).toLocaleString('id-ID');
}

export function getTodayYmd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

export function getCurrentMonthYm(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return y + '-' + m;
}

const BULAN_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des'
];

const BULAN_FULL_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

export function formatDateId(ymd: string): string {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}/.test(ymd)) return ymd || '-';
  const parts = ymd.substring(0, 10).split('-');
  const year = parts[0];
  const monthIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
  const day = parseInt(parts[2], 10);
  return day + ' ' + BULAN_ID[monthIdx] + ' ' + year;
}

export function formatMonthLabel(ym: string): string {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || '-';
  const parts = ym.split('-');
  const monthIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
  return BULAN_FULL_ID[monthIdx] + ' ' + parts[0];
}

export function getDaysUntilDue(dueYmd: string): number {
  if (!dueYmd) return 999;
  const todayStr = getTodayYmd();
  const today = new Date(todayStr + 'T00:00:00');
  const due = new Date(dueYmd.substring(0, 10) + 'T00:00:00');
  const diffMs = due.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function getInitials(name: string): string {
  const clean = (name || 'DK').trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.substring(0, 2).toUpperCase();
}

export function parseNumericInput(val: string): number {
  const cleaned = String(val || '').replace(/[^\d.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

export function exportTransaksiToCsv(
  items: Transaksi[],
  dompetList: Dompet[],
  filenamePrefix: string
): void {
  const dompetMap = new Map<string, string>();
  dompetList.forEach((d) => dompetMap.set(d.id, d.namaDompet));

  const headers = [
    'ID',
    'Tanggal',
    'Jenis',
    'Kategori',
    'Dompet Sumber',
    'Dompet Tujuan',
    'Nominal',
    'Catatan',
    'Dicatat Oleh'
  ];

  const rows = items.map((t) => [
    t.id,
    t.tanggal,
    t.jenis,
    t.kategori,
    dompetMap.get(t.dompetId) || t.dompetId,
    t.dompetTujuanId ? dompetMap.get(t.dompetTujuanId) || t.dompetTujuanId : '-',
    t.nominal,
    t.catatan,
    t.profilNama
  ]);

  const csvLines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filenamePrefix + '-' + getTodayYmd() + '.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
