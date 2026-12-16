import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  PiggyBank,
  ShieldCheck,
  CalendarClock,
  ChevronRight,
  Pencil,
  Trash2
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  formatDateId,
  formatMonthLabel,
  formatRupiah,
  getDaysUntilDue
} from '../utils/format';
import { WaveStatsChart } from '../components/WaveStatsChart';
import { Modal } from '../components/Modal';
import { NumericInput } from '../components/NumericInput';
import { CategoryIcon } from '../components/CategoryIcon';
import { gasApi } from '../services/api';
import { Dompet } from '../types/finance';

const WALLET_COLORS = ['#8B5CF6', '#D946EF', '#10B981', '#06B6D4', '#F59E0B', '#F43F5E'];

export const BerandaPage: React.FC = () => {
  const {
    bootstrap,
    loading,
    selectedMonth,
    setSelectedMonth,
    invalidateAndRefresh,
    showToast,
    confirmAction
  } = useFinance();
  const navigate = useNavigate();

  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Dompet | null>(null);
  const [wNama, setWNama] = useState('');
  const [wJenis, setWJenis] = useState('Bank');
  const [wSaldoAwal, setWSaldoAwal] = useState('0');
  const [wWarna, setWWarna] = useState(WALLET_COLORS[0]);
  const [savingWallet, setSavingWallet] = useState(false);

  const dashboard = bootstrap?.dashboard;
  const wallets = bootstrap?.dompet || [];
  const kategoriMap = useMemo(() => {
    const map = new Map<string, { ikon: string; warna: string }>();
    (bootstrap?.kategori || []).forEach((k) => {
      map.set(k.namaKategori, { ikon: k.ikon, warna: k.warna });
    });
    return map;
  }, [bootstrap]);

  const walletMap = useMemo(() => {
    const map = new Map<string, string>();
    wallets.forEach((w) => map.set(w.id, w.namaDompet));
    return map;
  }, [wallets]);

  const openAddWallet = () => {
    setEditingWallet(null);
    setWNama('');
    setWJenis('Bank');
    setWSaldoAwal('0');
    setWWarna(WALLET_COLORS[0]);
    setWalletModalOpen(true);
  };

  const openEditWallet = (w: Dompet) => {
    setEditingWallet(w);
    setWNama(w.namaDompet);
    setWJenis(w.jenis);
    setWSaldoAwal(String(w.saldoAwal));
    setWWarna(w.warnaAksen || WALLET_COLORS[0]);
    setWalletModalOpen(true);
  };

  const handleSaveWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wNama.trim()) return;
    setSavingWallet(true);
    try {
      const payload = {
        namaDompet: wNama.trim(),
        jenis: wJenis,
        saldoAwal: Number(wSaldoAwal) || 0,
        warnaAksen: wWarna
      };
      if (editingWallet) {
        await gasApi.updateDompet({ id: editingWallet.id, ...payload });
        showToast('Dompet "' + wNama.trim() + '" diperbarui.');
      } else {
        await gasApi.createDompet(payload);
        showToast('Dompet baru "' + wNama.trim() + '" ditambahkan.');
      }
      setWalletModalOpen(false);
      await invalidateAndRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan dompet.', 'error');
    } finally {
      setSavingWallet(false);
    }
  };

  const handleDeleteWallet = async (w: Dompet) => {
    const ok = await confirmAction({
      title: 'Arsipkan Dompet?',
      message: 'Dompet "' + w.namaDompet + '" akan diarsipkan dari daftar dompet aktif.',
      note: 'Riwayat transaksi lama yang memakai dompet ini tetap aman di Google Sheets.',
      confirmLabel: 'Ya, Arsipkan',
      tone: 'warning'
    });
    if (!ok) return;
    setSavingWallet(true);
    try {
      await gasApi.deleteDompet(w.id);
      showToast('Dompet "' + w.namaDompet + '" diarsipkan.');
      await invalidateAndRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus dompet.', 'error');
    } finally {
      setSavingWallet(false);
    }
  };

  if (loading && !bootstrap) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-44 rounded-3xl bg-obsidian-850" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-24 rounded-3xl bg-obsidian-850" />
          <div className="h-24 rounded-3xl bg-obsidian-850" />
        </div>
        <div className="h-56 rounded-3xl bg-obsidian-850" />
      </div>
    );
  }

  const totalSaldo = dashboard?.totalSaldo ?? 0;
  const pemasukanBulan = dashboard?.pemasukanBulan ?? 0;
  const pengeluaranBulan = dashboard?.pengeluaranBulan ?? 0;
  const netBulan = dashboard?.netBulan ?? 0;

  return (
    <div className="space-y-5">
      {/* Page Title & Month Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Beranda</h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Ringkasan keuangan periode {formatMonthLabel(selectedMonth)}
          </p>
        </div>
        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          aria-label="Pilih bulan laporan"
          className="px-3.5 py-2 rounded-xl bg-obsidian-850 border border-white/10 text-xs sm:text-sm font-semibold text-white focus:outline-none focus:border-violet-400"
        />
      </div>

      {/* Main Grid: Hero Card + Multi-Dompet + Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column on Desktop */}
        <div className="lg:col-span-7 space-y-5">
          {/* Hero Balance Card ala desain referensi */}
          <div className="card-hero-purple rounded-3xl p-5 sm:p-6 relative overflow-hidden">
            {/* Subtle geometric wave pattern */}
            <svg
              className="pointer-events-none absolute -right-10 -bottom-10 w-56 h-56 opacity-20"
              viewBox="0 0 200 200"
              fill="none"
            >
              <circle cx="100" cy="100" r="88" stroke="white" strokeWidth="1.2" />
              <circle cx="100" cy="100" r="68" stroke="white" strokeWidth="1.2" />
              <circle cx="100" cy="100" r="48" stroke="white" strokeWidth="1.2" />
              <circle cx="100" cy="100" r="28" stroke="white" strokeWidth="1.2" />
            </svg>

            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 bg-black/20 backdrop-blur-sm px-3 py-1 rounded-full">
                  <Wallet className="w-3.5 h-3.5" /> Total Saldo ({wallets.length} Dompet)
                </span>
                <span className="text-xs font-semibold text-white/85">
                  Arus kas: {netBulan >= 0 ? '+' : ''}
                  {formatRupiah(netBulan)}
                </span>
              </div>

              <div className="mt-4">
                <p className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight break-words">
                  {formatRupiah(totalSaldo)}
                </p>
                <p className="text-xs text-white/80 mt-1">
                  Tersinkron otomatis ke Google Sheets keluarga
                </p>
              </div>

              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/transaksi?action=add')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white text-obsidian-950 text-xs font-bold hover:bg-slate-100 transition shadow"
                >
                  <Plus className="w-4 h-4" /> Catat Transaksi
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/transaksi?action=transfer')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-black/25 hover:bg-black/35 text-white text-xs font-semibold backdrop-blur-sm border border-white/20 transition"
                >
                  <ArrowLeftRight className="w-4 h-4" /> Transfer
                </button>
                <button
                  type="button"
                  onClick={openAddWallet}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-black/20 hover:bg-black/30 text-white text-xs font-semibold backdrop-blur-sm border border-white/15 transition"
                >
                  + Dompet
                </button>
              </div>
            </div>
          </div>

          {/* 2-Column Pemasukan & Pengeluaran Grid (anti-tumpuk vertikal) */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="card-surface rounded-3xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold text-slate-400">Pemasukan</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <ArrowDownLeft className="w-4 h-4" />
                </div>
              </div>
              <p className="text-base sm:text-xl font-extrabold text-emerald-400 break-words">
                {formatRupiah(pemasukanBulan)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">{formatMonthLabel(selectedMonth)}</p>
            </div>

            <div className="card-surface rounded-3xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold text-slate-400">Pengeluaran</span>
                <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </div>
              <p className="text-base sm:text-xl font-extrabold text-rose-400 break-words">
                {formatRupiah(pengeluaranBulan)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">{formatMonthLabel(selectedMonth)}</p>
            </div>
          </div>

          {/* Multi-Dompet Breakdown */}
          <div className="card-surface rounded-3xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">Daftar Dompet</h3>
                <p className="text-xs text-slate-400">Saldo aktual tiap rekening & kas</p>
              </div>
              <button
                type="button"
                onClick={openAddWallet}
                className="text-xs font-semibold text-violet-300 hover:text-violet-200 transition"
              >
                + Tambah
              </button>
            </div>

            {wallets.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Belum ada dompet. Jalankan setup database atau tambah dompet baru.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {wallets.map((w) => (
                  <div
                    key={w.id}
                    className="p-3.5 rounded-2xl bg-obsidian-950/75 border border-white/10 hover:border-violet-400/35 transition group"
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: w.warnaAksen || '#8B5CF6' }}
                        />
                        <span className="text-xs font-bold text-white truncate">{w.namaDompet}</span>
                      </div>
                      <div className="flex items-center gap-1 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition">
                        <button
                          type="button"
                          onClick={() => openEditWallet(w)}
                          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10"
                          aria-label={'Edit ' + w.namaDompet}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        {wallets.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteWallet(w)}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                            aria-label={'Arsipkan ' + w.namaDompet}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{w.jenis}</p>
                    <p className="text-sm font-extrabold text-white mt-2 break-words">
                      {formatRupiah(w.saldoSaatIni)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Wave Statistics Chart */}
          <WaveStatsChart
            series={dashboard?.monthlySeries || []}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            pemasukanBulan={pemasukanBulan}
            pengeluaranBulan={pengeluaranBulan}
          />
        </div>

        {/* Right Column on Desktop */}
        <div className="lg:col-span-5 space-y-5">
          {/* Progress Tabungan & Dana Darurat */}
          <div className="card-surface rounded-3xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">Tabungan & Dana Darurat</h3>
                <p className="text-xs text-slate-400">Progress target keuangan keluarga</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/tabungan')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-violet-200"
              >
                Detail <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div
                onClick={() => navigate('/tabungan')}
                className="p-3.5 rounded-2xl bg-obsidian-950/75 border border-white/10 hover:border-violet-400/35 cursor-pointer transition"
              >
                <div className="w-9 h-9 rounded-xl bg-violet-500/20 text-violet-300 flex items-center justify-center mb-3">
                  <PiggyBank className="w-4 h-4" />
                </div>
                <p className="text-xs font-bold text-white">Tabungan</p>
                <p className="text-sm font-extrabold text-violet-300 mt-1 break-words">
                  {formatRupiah(dashboard?.totalTabungan ?? 0)}
                </p>
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-slate-400">Progress</span>
                    <span className="font-bold text-white">{dashboard?.progressTabunganPct ?? 0}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all"
                      style={{ width: (dashboard?.progressTabunganPct ?? 0) + '%' }}
                    />
                  </div>
                </div>
              </div>

              <div
                onClick={() => navigate('/tabungan')}
                className="p-3.5 rounded-2xl bg-obsidian-950/75 border border-white/10 hover:border-emerald-400/35 cursor-pointer transition"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center mb-3">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <p className="text-xs font-bold text-white">Dana Darurat</p>
                <p className="text-sm font-extrabold text-emerald-300 mt-1 break-words">
                  {formatRupiah(dashboard?.totalDanaDarurat ?? 0)}
                </p>
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-slate-400">Progress</span>
                    <span className="font-bold text-white">{dashboard?.progressDanaDaruratPct ?? 0}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all"
                      style={{ width: (dashboard?.progressDanaDaruratPct ?? 0) + '%' }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Cicilan Jatuh Tempo */}
          <div className="card-surface rounded-3xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">Cicilan Jatuh Tempo</h3>
                <p className="text-xs text-slate-400">Tagihan aktif terdekat</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/cicilan')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-violet-200"
              >
                Kelola <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!dashboard?.cicilanJatuhTempo || dashboard.cicilanJatuhTempo.length === 0 ? (
              <div className="p-4 rounded-2xl bg-obsidian-950/60 border border-white/5 text-center">
                <CalendarClock className="w-6 h-6 text-slate-500 mx-auto mb-1.5" />
                <p className="text-xs text-slate-400">Tidak ada cicilan aktif yang jatuh tempo.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {dashboard.cicilanJatuhTempo.slice(0, 4).map((c) => {
                  const days = getDaysUntilDue(c.tanggalJatuhTempo);
                  const badgeClass =
                    days < 0
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                      : days <= 5
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                      : 'bg-violet-500/20 text-violet-200 border-violet-400/30';
                  const badgeText =
                    days < 0
                      ? 'Lewat ' + Math.abs(days) + ' hr'
                      : days === 0
                      ? 'Hari ini'
                      : days + ' hari lagi';

                  return (
                    <div
                      key={c.id}
                      onClick={() => navigate('/cicilan')}
                      className="p-3.5 rounded-2xl bg-obsidian-950/75 border border-white/10 hover:border-violet-400/35 cursor-pointer transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-white leading-snug">{c.namaCicilan}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Jatuh tempo {formatDateId(c.tanggalJatuhTempo)} • {c.sudahBayarBulan}/{c.tenor} bln
                          </p>
                        </div>
                        <span className={'px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ' + badgeClass}>
                          {badgeText}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-white/5">
                        <span className="text-xs text-slate-400">Angsuran/bulan</span>
                        <span className="text-sm font-extrabold text-white">
                          {formatRupiah(c.cicilanPerBulan)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Transaksi Terbaru */}
          <div className="card-surface rounded-3xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">Transaksi Terbaru</h3>
                <p className="text-xs text-slate-400">Aktivitas terakhir keluarga</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/transaksi')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-violet-200"
              >
                Lihat Semua <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!dashboard?.recentTransaksi || dashboard.recentTransaksi.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                Belum ada transaksi tercatat. Klik "Catat Transaksi" untuk memulai.
              </p>
            ) : (
              <div className="space-y-2.5">
                {dashboard.recentTransaksi.map((t) => {
                  const meta = kategoriMap.get(t.kategori);
                  const isMasuk = t.jenis === 'Pemasukan';
                  const isTransfer = t.jenis === 'Transfer';
                  return (
                    <div
                      key={t.id}
                      onClick={() => navigate('/transaksi')}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-obsidian-950/65 border border-white/5 hover:border-violet-400/25 cursor-pointer transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: isTransfer
                              ? 'rgba(139, 92, 246, 0.18)'
                              : (meta?.warna || '#8B5CF6') + '26',
                            color: isTransfer ? '#C4B5FD' : meta?.warna || '#C4B5FD'
                          }}
                        >
                          <CategoryIcon name={isTransfer ? 'transfer' : meta?.ikon} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-white leading-snug break-words">
                            {t.kategori}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 break-words">
                            {walletMap.get(t.dompetId) || 'Dompet'} • {t.profilNama} • {formatDateId(t.tanggal)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={
                          'text-xs sm:text-sm font-extrabold shrink-0 ' +
                          (isMasuk ? 'text-emerald-400' : isTransfer ? 'text-violet-300' : 'text-rose-400')
                        }
                      >
                        {isMasuk ? '+' : isTransfer ? '' : '-'}
                        {formatRupiah(t.nominal)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Tambah / Edit Dompet */}
      <Modal
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        title={editingWallet ? 'Edit Dompet' : 'Tambah Dompet Baru'}
        subtitle="Atur sumber dana untuk pelacakan saldo terpisah"
      >
        <form onSubmit={handleSaveWallet} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nama Dompet</label>
            <input
              type="text"
              value={wNama}
              onChange={(e) => setWNama(e.target.value)}
              placeholder="Misal: BCA Keluarga, GoPay, Dompet Tunai"
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Jenis</label>
              <select
                value={wJenis}
                onChange={(e) => setWJenis(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
              >
                <option value="Tunai">Tunai</option>
                <option value="Bank">Bank</option>
                <option value="E-Wallet">E-Wallet</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Saldo Awal</label>
              <NumericInput
                value={wSaldoAwal}
                onChange={setWSaldoAwal}
                placeholder="0"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">Warna Aksen</label>
            <div className="flex items-center gap-2.5">
              {WALLET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setWWarna(c)}
                  className={
                    'w-7 h-7 rounded-full transition ' +
                    (wWarna === c ? 'ring-2 ring-white ring-offset-2 ring-offset-obsidian-900 scale-110' : '')
                  }
                  style={{ backgroundColor: c }}
                  aria-label={'Warna ' + c}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingWallet}
            className="w-full btn-primary py-3 rounded-xl text-sm font-bold text-white disabled:opacity-50"
          >
            {savingWallet ? 'Menyimpan...' : editingWallet ? 'Simpan Perubahan' : 'Simpan Dompet'}
          </button>
        </form>
      </Modal>
    </div>
  );
};
