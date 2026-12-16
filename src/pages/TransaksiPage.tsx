import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  ArrowLeftRight,
  Download,
  Tag,
  Search,
  Pencil,
  Trash2,
  Loader2,
  Filter
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { gasApi } from '../services/api';
import { Transaksi, TransaksiFilter, TransaksiPaginatedResult } from '../types/finance';
import {
  exportTransaksiToCsv,
  formatDateId,
  formatRupiah,
  getCurrentMonthYm,
  getTodayYmd
} from '../utils/format';
import { Modal } from '../components/Modal';
import { CategoryIcon } from '../components/CategoryIcon';

const PAGE_LIMIT = 20;
const CAT_COLORS = ['#F43F5E', '#8B5CF6', '#D946EF', '#10B981', '#F59E0B', '#06B6D4', '#3B82F6'];
const CAT_ICONS = [
  'utensils',
  'shopping-bag',
  'car',
  'zap',
  'heart-pulse',
  'graduation-cap',
  'home',
  'wallet',
  'trending-up',
  'sparkles',
  'tag',
  'receipt'
];

export const TransaksiPage: React.FC = () => {
  const {
    bootstrap,
    activeProfile,
    isConfigured,
    getTransaksiCached,
    getCachedTransaksiSync,
    invalidateAndRefresh,
    consumeCalculatorPrefill,
    showToast
  } = useFinance();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filter, setFilter] = useState<TransaksiFilter>({
    month: getCurrentMonthYm(),
    jenis: 'Semua',
    kategori: 'Semua',
    dompetId: 'Semua',
    profil: 'Semua',
    search: ''
  });
  const [searchInput, setSearchInput] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [result, setResult] = useState<TransaksiPaginatedResult | null>(() =>
    getCachedTransaksiSync({
      month: getCurrentMonthYm(),
      jenis: 'Semua',
      kategori: 'Semua',
      dompetId: 'Semua',
      profil: 'Semua',
      search: ''
    })
  );
  const [fetching, setFetching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Add/Edit Transaksi Modal State
  const [trxModalOpen, setTrxModalOpen] = useState(false);
  const [editingTrx, setEditingTrx] = useState<Transaksi | null>(null);
  const [fJenis, setFJenis] = useState<'Pemasukan' | 'Pengeluaran'>('Pengeluaran');
  const [fKategori, setFKategori] = useState('');
  const [fDompetId, setFDompetId] = useState('');
  const [fNominal, setFNominal] = useState('');
  const [fTanggal, setFTanggal] = useState(getTodayYmd());
  const [fCatatan, setFCatatan] = useState('');
  const [savingTrx, setSavingTrx] = useState(false);

  // Transfer Modal State
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [tfAsal, setTfAsal] = useState('');
  const [tfTujuan, setTfTujuan] = useState('');
  const [tfNominal, setTfNominal] = useState('');
  const [tfTanggal, setTfTanggal] = useState(getTodayYmd());
  const [tfCatatan, setTfCatatan] = useState('');
  const [savingTransfer, setSavingTransfer] = useState(false);

  // Kategori Modal State
  const [katModalOpen, setKatModalOpen] = useState(false);
  const [kNama, setKNama] = useState('');
  const [kJenis, setKJenis] = useState<'Pemasukan' | 'Pengeluaran'>('Pengeluaran');
  const [kIkon, setKIkon] = useState('tag');
  const [kWarna, setKWarna] = useState(CAT_COLORS[0]);
  const [savingKat, setSavingKat] = useState(false);

  const wallets = bootstrap?.dompet || [];
  const categories = bootstrap?.kategori || [];
  const profiles = bootstrap?.profil || [];

  const walletMap = useMemo(() => {
    const m = new Map<string, string>();
    wallets.forEach((w) => m.set(w.id, w.namaDompet));
    return m;
  }, [wallets]);

  const kategoriMetaMap = useMemo(() => {
    const m = new Map<string, { ikon: string; warna: string }>();
    categories.forEach((c) => m.set(c.namaKategori, { ikon: c.ikon, warna: c.warna }));
    return m;
  }, [categories]);

  const filteredCategoriesForForm = useMemo(
    () => categories.filter((c) => c.jenis === fJenis),
    [categories, fJenis]
  );

  const loadList = useCallback(
    async (targetFilter: TransaksiFilter, force = false) => {
      if (!isConfigured) return;
      const cached = !force ? getCachedTransaksiSync(targetFilter) : null;
      if (cached) {
        setResult(cached);
        return;
      }
      setFetching(true);
      try {
        const res = await getTransaksiCached(targetFilter, { force, limit: PAGE_LIMIT, appendOffset: 0 });
        setResult(res);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memuat transaksi.', 'error');
      } finally {
        setFetching(false);
      }
    },
    [isConfigured, getCachedTransaksiSync, getTransaksiCached, showToast]
  );

  // Debounce pencarian backend
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilter((prev) => (prev.search === searchInput ? prev : { ...prev, search: searchInput }));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    loadList(filter, false);
  }, [filter, loadList]);

  const openAddModal = useCallback(
    (prefillNominal?: number) => {
      setEditingTrx(null);
      setFJenis('Pengeluaran');
      const firstCat = categories.find((c) => c.jenis === 'Pengeluaran');
      setFKategori(firstCat ? firstCat.namaKategori : 'Pengeluaran Lain');
      setFDompetId(wallets[0]?.id || '');
      setFNominal(prefillNominal && prefillNominal > 0 ? String(Math.round(prefillNominal)) : '');
      setFTanggal(getTodayYmd());
      setFCatatan('');
      setTrxModalOpen(true);
    },
    [categories, wallets]
  );

  const openTransferModal = useCallback(() => {
    setTfAsal(wallets[0]?.id || '');
    setTfTujuan(wallets[1]?.id || wallets[0]?.id || '');
    setTfNominal('');
    setTfTanggal(getTodayYmd());
    setTfCatatan('');
    setTransferModalOpen(true);
  }, [wallets]);

  // Tangkap prefill dari halaman Kalkulator atau query param ?action=add|transfer
  useEffect(() => {
    const fromCalc = consumeCalculatorPrefill('transaksi');
    if (fromCalc !== null) {
      openAddModal(fromCalc);
      return;
    }
    const action = searchParams.get('action');
    if (action === 'add') {
      openAddModal();
      setSearchParams({}, { replace: true });
    } else if (action === 'transfer') {
      openTransferModal();
      setSearchParams({}, { replace: true });
    }
  }, [consumeCalculatorPrefill, openAddModal, openTransferModal, searchParams, setSearchParams]);

  // Pastikan dompet default terisi jika modal terbuka saat bootstrap baru selesai
  useEffect(() => {
    if (trxModalOpen && !fDompetId && wallets.length > 0) {
      setFDompetId(wallets[0].id);
    }
  }, [trxModalOpen, fDompetId, wallets]);

  // Sinkronkan kategori default saat jenis diganti di form tambah
  useEffect(() => {
    if (!trxModalOpen || editingTrx) return;
    const exists = filteredCategoriesForForm.some((c) => c.namaKategori === fKategori);
    if (!exists && filteredCategoriesForForm.length > 0) {
      setFKategori(filteredCategoriesForForm[0].namaKategori);
    }
  }, [fJenis, filteredCategoriesForForm, fKategori, trxModalOpen, editingTrx]);

  const openEditModal = (t: Transaksi) => {
    if (t.jenis === 'Transfer') {
      showToast('Transaksi Transfer dapat dihapus lalu dibuat ulang jika ingin mengubah nominal.', 'info');
      return;
    }
    setEditingTrx(t);
    setFJenis(t.jenis === 'Pemasukan' ? 'Pemasukan' : 'Pengeluaran');
    setFKategori(t.kategori);
    setFDompetId(t.dompetId);
    setFNominal(String(t.nominal));
    setFTanggal(t.tanggal);
    setFCatatan(t.catatan);
    setTrxModalOpen(true);
  };

  const handleSaveTrx = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(fNominal);
    if (!num || num <= 0) {
      showToast('Nominal wajib lebih dari 0.', 'error');
      return;
    }
    if (!fDompetId) {
      showToast('Pilih dompet terlebih dahulu.', 'error');
      return;
    }

    setSavingTrx(true);
    try {
      const payload = {
        jenis: fJenis,
        kategori: fKategori || 'Lainnya',
        dompetId: fDompetId,
        nominal: num,
        tanggal: fTanggal,
        catatan: fCatatan.trim(),
        profilNama: activeProfile?.nama || 'Keluarga'
      };
      if (editingTrx) {
        await gasApi.updateTransaksi({ id: editingTrx.id, ...payload });
        showToast('Transaksi berhasil diperbarui.');
      } else {
        await gasApi.createTransaksi(payload);
        showToast('Transaksi berhasil disimpan.');
      }
      setTrxModalOpen(false);
      await invalidateAndRefresh();
      await loadList(filter, true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.', 'error');
    } finally {
      setSavingTrx(false);
    }
  };

  const handleDeleteTrx = async (t: Transaksi) => {
    let confirmMsg = 'Hapus transaksi "' + t.kategori + '" sebesar ' + formatRupiah(t.nominal) + '?';
    if (t.sumberRef.startsWith('TAB-')) {
      confirmMsg += '\n\nCatatan: Saldo terkumpul pada target Tabungan terkait juga akan otomatis dikurangi.';
    } else if (t.sumberRef.startsWith('CCL-')) {
      confirmMsg += '\n\nPeringatan: Ini adalah catatan pembayaran Cicilan. Progress cicilan terkait akan disesuaikan kembali.';
    }
    if (!window.confirm(confirmMsg)) return;

    try {
      await gasApi.deleteTransaksi(t.id);
      showToast('Transaksi dihapus dan saldo dompet diperbarui.');
      await invalidateAndRefresh();
      await loadList(filter, true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus transaksi.', 'error');
    }
  };

  const handleSaveTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(tfNominal);
    if (!tfAsal || !tfTujuan || tfAsal === tfTujuan) {
      showToast('Dompet asal dan tujuan harus berbeda.', 'error');
      return;
    }
    if (!num || num <= 0) {
      showToast('Nominal transfer harus lebih dari 0.', 'error');
      return;
    }

    setSavingTransfer(true);
    try {
      await gasApi.createTransfer({
        dompetId: tfAsal,
        dompetTujuanId: tfTujuan,
        nominal: num,
        tanggal: tfTanggal,
        catatan: tfCatatan.trim() || 'Transfer antar dompet',
        profilNama: activeProfile?.nama || 'Keluarga'
      });
      showToast('Transfer antar dompet berhasil dicatat.');
      setTransferModalOpen(false);
      await invalidateAndRefresh();
      await loadList(filter, true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mencatat transfer.', 'error');
    } finally {
      setSavingTransfer(false);
    }
  };

  const handleLoadMore = async () => {
    if (!result || !result.hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await getTransaksiCached(filter, {
        limit: PAGE_LIMIT,
        appendOffset: result.items.length
      });
      setResult(next);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat halaman berikutnya.', 'error');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const all = await gasApi.exportTransaksi(filter);
      if (all.items.length === 0) {
        showToast('Tidak ada data transaksi pada filter ini untuk diunduh.', 'info');
        return;
      }
      exportTransaksiToCsv(all.items, wallets, 'DompetKu-Transaksi-' + (filter.month || 'Semua'));
      showToast('File CSV berhasil diunduh (' + all.items.length + ' baris).');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal export CSV.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleAddKategori = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kNama.trim()) return;
    setSavingKat(true);
    try {
      await gasApi.createKategori({
        namaKategori: kNama.trim(),
        jenis: kJenis,
        ikon: kIkon,
        warna: kWarna
      });
      setKNama('');
      await invalidateAndRefresh();
      showToast('Kategori baru "' + kNama.trim() + '" ditambahkan.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah kategori.', 'error');
    } finally {
      setSavingKat(false);
    }
  };

  const handleDeleteKategori = async (id: string, name: string) => {
    if (!window.confirm('Nonaktifkan kategori "' + name + '"?')) return;
    try {
      await gasApi.deleteKategori(id);
      await invalidateAndRefresh();
      showToast('Kategori "' + name + '" dinonaktifkan.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus kategori.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Transaksi</h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Kelola pemasukan, pengeluaran, transfer & kategori keluarga
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openAddModal()}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white"
          >
            <Plus className="w-4 h-4" /> Catat
          </button>
          <button
            type="button"
            onClick={openTransferModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-obsidian-850 border border-white/10 hover:border-violet-400/40 text-xs font-semibold text-white transition"
          >
            <ArrowLeftRight className="w-4 h-4 text-violet-300" /> Transfer
          </button>
          <button
            type="button"
            onClick={() => setKatModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-obsidian-850 border border-white/10 hover:border-violet-400/40 text-xs font-semibold text-white transition"
          >
            <Tag className="w-4 h-4 text-fuchsia-300" /> Kategori
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-obsidian-850 border border-white/10 hover:border-emerald-400/40 text-xs font-semibold text-emerald-300 transition disabled:opacity-50"
          >
            <Download className="w-4 h-4" /> {exporting ? 'Mengunduh...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {/* 3-Column Compact Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="card-surface rounded-2xl p-3.5">
          <p className="text-[11px] text-slate-400">Pemasukan</p>
          <p className="text-xs sm:text-base font-extrabold text-emerald-400 mt-1 break-words">
            {formatRupiah(result?.summary.totalPemasukan ?? 0)}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-3.5">
          <p className="text-[11px] text-slate-400">Pengeluaran</p>
          <p className="text-xs sm:text-base font-extrabold text-rose-400 mt-1 break-words">
            {formatRupiah(result?.summary.totalPengeluaran ?? 0)}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-3.5">
          <p className="text-[11px] text-slate-400">Transfer</p>
          <p className="text-xs sm:text-base font-extrabold text-violet-300 mt-1 break-words">
            {formatRupiah(result?.summary.totalTransfer ?? 0)}
          </p>
        </div>
      </div>

      {/* Search & Backend Filter Panel */}
      <div className="card-surface rounded-3xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari catatan, kategori, ID, atau pencatat..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-400"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="month"
              value={filter.month}
              onChange={(e) => setFilter((p) => ({ ...p, month: e.target.value }))}
              aria-label="Filter bulan"
              className="flex-1 sm:flex-none px-3 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs sm:text-sm text-white focus:outline-none focus:border-violet-400"
            />
            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className={
                'inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition ' +
                (showFilters
                  ? 'bg-violet-600/25 border-violet-400/50 text-white'
                  : 'bg-obsidian-950 border-white/10 text-slate-300 hover:border-violet-400/35')
              }
            >
              <Filter className="w-4 h-4" /> Filter
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-white/10">
            <select
              value={filter.jenis}
              onChange={(e) => setFilter((p) => ({ ...p, jenis: e.target.value }))}
              className="px-3 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white focus:outline-none focus:border-violet-400"
            >
              <option value="Semua">Semua Jenis</option>
              <option value="Pemasukan">Pemasukan</option>
              <option value="Pengeluaran">Pengeluaran</option>
              <option value="Transfer">Transfer</option>
            </select>

            <select
              value={filter.dompetId}
              onChange={(e) => setFilter((p) => ({ ...p, dompetId: e.target.value }))}
              className="px-3 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white focus:outline-none focus:border-violet-400"
            >
              <option value="Semua">Semua Dompet</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.namaDompet}
                </option>
              ))}
            </select>

            <select
              value={filter.kategori}
              onChange={(e) => setFilter((p) => ({ ...p, kategori: e.target.value }))}
              className="px-3 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white focus:outline-none focus:border-violet-400"
            >
              <option value="Semua">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.namaKategori}>
                  {c.namaKategori}
                </option>
              ))}
            </select>

            <select
              value={filter.profil}
              onChange={(e) => setFilter((p) => ({ ...p, profil: e.target.value }))}
              className="px-3 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white focus:outline-none focus:border-violet-400"
            >
              <option value="Semua">Semua Pencatat</option>
              {profiles.map((pr) => (
                <option key={pr.id} value={pr.nama}>
                  {pr.nama}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Transaction List (Anti-Potong / Baris Gendut Rapi) */}
      <div className="card-surface rounded-3xl p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3.5">
          <p className="text-xs font-semibold text-slate-400">
            Menampilkan {result?.items.length ?? 0} dari {result?.total ?? 0} transaksi
          </p>
          {filter.month && (
            <button
              type="button"
              onClick={() => setFilter((p) => ({ ...p, month: '' }))}
              className="text-[11px] font-semibold text-violet-300 hover:underline"
            >
              Tampilkan semua bulan
            </button>
          )}
        </div>

        {fetching && !result ? (
          <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
            <span className="text-xs">Memuat transaksi dari Google Sheets...</span>
          </div>
        ) : !result || result.items.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-semibold text-slate-300">Belum ada transaksi ditemukan</p>
            <p className="text-xs text-slate-500 mt-1">
              Ubah filter atau klik tombol "Catat" untuk menambah transaksi baru.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {result.items.map((t) => {
              const meta = kategoriMetaMap.get(t.kategori);
              const isMasuk = t.jenis === 'Pemasukan';
              const isTransfer = t.jenis === 'Transfer';
              const dompetAsal = walletMap.get(t.dompetId) || t.dompetId;
              const dompetTujuan = t.dompetTujuanId ? walletMap.get(t.dompetTujuanId) || t.dompetTujuanId : '';

              return (
                <div
                  key={t.id}
                  className="p-3.5 rounded-2xl bg-obsidian-950/70 border border-white/5 hover:border-violet-400/25 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5"
                      style={{
                        backgroundColor: isTransfer
                          ? 'rgba(139, 92, 246, 0.2)'
                          : (meta?.warna || '#8B5CF6') + '26',
                        color: isTransfer ? '#C4B5FD' : meta?.warna || '#C4B5FD'
                      }}
                    >
                      <CategoryIcon name={isTransfer ? 'transfer' : meta?.ikon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-white leading-snug">{t.kategori}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/5 text-slate-300">
                          {isTransfer ? dompetAsal + ' → ' + dompetTujuan : dompetAsal}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-200">
                          {t.profilNama}
                        </span>
                      </div>
                      {t.catatan && (
                        <p className="text-xs text-slate-300 leading-relaxed break-words">{t.catatan}</p>
                      )}
                      <p className="text-[11px] text-slate-500">
                        {formatDateId(t.tanggal)} • {t.id}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0 shrink-0">
                    <span
                      className={
                        'text-sm sm:text-base font-extrabold ' +
                        (isMasuk ? 'text-emerald-400' : isTransfer ? 'text-violet-300' : 'text-rose-400')
                      }
                    >
                      {isMasuk ? '+' : isTransfer ? '' : '-'}
                      {formatRupiah(t.nominal)}
                    </span>
                    <div className="flex items-center gap-1">
                      {!isTransfer && (
                        <button
                          type="button"
                          onClick={() => openEditModal(t)}
                          className="p-2 rounded-xl bg-white/5 text-slate-300 hover:bg-violet-500/20 hover:text-white transition"
                          aria-label={'Edit ' + t.id}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteTrx(t)}
                        className="p-2 rounded-xl bg-white/5 text-slate-300 hover:bg-rose-500/20 hover:text-rose-300 transition"
                        aria-label={'Hapus ' + t.id}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {result.hasMore && (
              <div className="pt-3 text-center">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-violet-200 transition disabled:opacity-50"
                >
                  {loadingMore ? 'Memuat...' : 'Muat Lebih Banyak'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Transaksi */}
      <Modal
        open={trxModalOpen}
        onClose={() => setTrxModalOpen(false)}
        title={editingTrx ? 'Edit Transaksi' : 'Catat Transaksi Baru'}
        subtitle={'Dicatat oleh: ' + (activeProfile?.nama || 'Keluarga')}
      >
        <form onSubmit={handleSaveTrx} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-obsidian-950 border border-white/10">
            <button
              type="button"
              onClick={() => setFJenis('Pengeluaran')}
              className={
                'py-2.5 rounded-xl text-xs font-bold transition ' +
                (fJenis === 'Pengeluaran'
                  ? 'bg-rose-500/25 text-rose-200 border border-rose-500/40'
                  : 'text-slate-400 hover:text-white')
              }
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => setFJenis('Pemasukan')}
              className={
                'py-2.5 rounded-xl text-xs font-bold transition ' +
                (fJenis === 'Pemasukan'
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-white')
              }
            >
              Pemasukan
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nominal (Rp)</label>
            <input
              type="number"
              min="1"
              step="1"
              value={fNominal}
              onChange={(e) => setFNominal(e.target.value)}
              placeholder="Contoh: 50000"
              className="w-full px-4 py-3 rounded-xl bg-obsidian-950 border border-white/10 text-lg font-extrabold text-white focus:outline-none focus:border-violet-400"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Kategori</label>
              <select
                value={fKategori}
                onChange={(e) => setFKategori(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                required
              >
                {filteredCategoriesForForm.map((c) => (
                  <option key={c.id} value={c.namaKategori}>
                    {c.namaKategori}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Dompet</label>
              <select
                value={fDompetId}
                onChange={(e) => setFDompetId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                required
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.namaDompet} ({formatRupiah(w.saldoSaatIni)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Tanggal</label>
            <input
              type="date"
              value={fTanggal}
              onChange={(e) => setFTanggal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Catatan (Opsional)</label>
            <input
              type="text"
              value={fCatatan}
              onChange={(e) => setFCatatan(e.target.value)}
              placeholder="Misal: Belanja sayur mingguan"
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
            />
          </div>

          <button
            type="submit"
            disabled={savingTrx}
            className="w-full btn-primary py-3 rounded-xl text-sm font-bold text-white disabled:opacity-50"
          >
            {savingTrx ? 'Menyimpan...' : editingTrx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
          </button>
        </form>
      </Modal>

      {/* Modal Transfer Antar Dompet */}
      <Modal
        open={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        title="Transfer Antar Dompet"
        subtitle="Pindahkan saldo tanpa memengaruhi total pengeluaran keluarga"
      >
        <form onSubmit={handleSaveTransfer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Dari Dompet</label>
              <select
                value={tfAsal}
                onChange={(e) => setTfAsal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                required
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.namaDompet} ({formatRupiah(w.saldoSaatIni)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Ke Dompet</label>
              <select
                value={tfTujuan}
                onChange={(e) => setTfTujuan(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                required
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.namaDompet} ({formatRupiah(w.saldoSaatIni)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nominal Transfer (Rp)</label>
            <input
              type="number"
              min="1"
              value={tfNominal}
              onChange={(e) => setTfNominal(e.target.value)}
              placeholder="Contoh: 500000"
              className="w-full px-4 py-3 rounded-xl bg-obsidian-950 border border-white/10 text-lg font-extrabold text-white focus:outline-none focus:border-violet-400"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Tanggal</label>
              <input
                type="date"
                value={tfTanggal}
                onChange={(e) => setTfTanggal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Catatan</label>
              <input
                type="text"
                value={tfCatatan}
                onChange={(e) => setTfCatatan(e.target.value)}
                placeholder="Misal: Top up e-wallet"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingTransfer}
            className="w-full btn-primary py-3 rounded-xl text-sm font-bold text-white disabled:opacity-50"
          >
            {savingTransfer ? 'Memproses Transfer...' : 'Simpan Transfer'}
          </button>
        </form>
      </Modal>

      {/* Modal Kelola Kategori */}
      <Modal
        open={katModalOpen}
        onClose={() => setKatModalOpen(false)}
        title="Kelola Kategori"
        subtitle="Tambah kategori sendiri sesuai kebutuhan keluarga"
      >
        <div className="space-y-5">
          <form onSubmit={handleAddKategori} className="space-y-3 p-3.5 rounded-2xl bg-obsidian-950/70 border border-white/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={kNama}
                onChange={(e) => setKNama(e.target.value)}
                placeholder="Nama kategori baru..."
                className="px-3.5 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                required
              />
              <select
                value={kJenis}
                onChange={(e) => setKJenis(e.target.value as 'Pemasukan' | 'Pengeluaran')}
                className="px-3.5 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
              >
                <option value="Pengeluaran">Pengeluaran</option>
                <option value="Pemasukan">Pemasukan</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {CAT_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setKIkon(ic)}
                  className={
                    'p-2 rounded-xl border transition ' +
                    (kIkon === ic
                      ? 'bg-violet-600/30 border-violet-400 text-white'
                      : 'bg-obsidian-900 border-white/5 text-slate-400 hover:text-white')
                  }
                >
                  <CategoryIcon name={ic} className="w-4 h-4" />
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {CAT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setKWarna(c)}
                    className={
                      'w-6 h-6 rounded-full transition ' +
                      (kWarna === c ? 'ring-2 ring-white ring-offset-2 ring-offset-obsidian-950' : '')
                    }
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                type="submit"
                disabled={savingKat || !kNama.trim()}
                className="btn-primary px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-50"
              >
                + Tambah
              </button>
            </div>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-obsidian-950/60 border border-white/5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: c.warna + '26', color: c.warna }}
                  >
                    <CategoryIcon name={c.ikon} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{c.namaKategori}</p>
                    <p className="text-[10px] text-slate-400">{c.jenis}</p>
                  </div>
                </div>
                {c.bawaan !== 'Ya' && (
                  <button
                    type="button"
                    onClick={() => handleDeleteKategori(c.id, c.namaKategori)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                    aria-label={'Hapus kategori ' + c.namaKategori}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
};
