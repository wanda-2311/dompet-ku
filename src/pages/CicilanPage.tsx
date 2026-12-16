import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Pencil,
  Plus,
  Trash2,
  Wallet
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { gasApi } from '../services/api';
import { Cicilan } from '../types/finance';
import {
  formatDateId,
  formatRupiah,
  getDaysUntilDue,
  getTodayYmd
} from '../utils/format';
import { Modal } from '../components/Modal';

export const CicilanPage: React.FC = () => {
  const {
    bootstrap,
    activeProfile,
    invalidateAndRefresh,
    consumeCalculatorPrefill,
    showToast
  } = useFinance();

  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Berjalan' | 'LUNAS'>('Semua');

  // Create / Edit Cicilan Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Cicilan | null>(null);
  const [fNama, setFNama] = useState('');
  const [fTotal, setFTotal] = useState('');
  const [fDp, setFDp] = useState('0');
  const [fTenor, setFTenor] = useState('12');
  const [fJatuhTempo, setFJatuhTempo] = useState(getTodayYmd());
  const [fDompetId, setFDompetId] = useState('');
  const [saving, setSaving] = useState(false);

  // Bayar Cicilan Modal
  const [payTarget, setPayTarget] = useState<Cicilan | null>(null);
  const [payDompetId, setPayDompetId] = useState('');
  const [payTanggal, setPayTanggal] = useState(getTodayYmd());
  const [paying, setPaying] = useState(false);

  const cicilanList = bootstrap?.cicilan || [];
  const wallets = bootstrap?.dompet || [];

  const filteredList = useMemo(() => {
    const base =
      statusFilter === 'Semua'
        ? cicilanList
        : cicilanList.filter((c) => c.status === statusFilter);
    return base.slice().sort((a, b) => {
      if (a.status === 'LUNAS' && b.status !== 'LUNAS') return 1;
      if (a.status !== 'LUNAS' && b.status === 'LUNAS') return -1;
      return a.tanggalJatuhTempo.localeCompare(b.tanggalJatuhTempo);
    });
  }, [cicilanList, statusFilter]);

  const summary = useMemo(() => {
    let totalSisa = 0;
    let aktifCount = 0;
    let bebanBulanan = 0;
    cicilanList.forEach((c) => {
      if (c.status !== 'LUNAS') {
        totalSisa += c.sisaBayar;
        aktifCount += 1;
        bebanBulanan += c.cicilanPerBulan;
      }
    });
    return { totalSisa, aktifCount, bebanBulanan };
  }, [cicilanList]);

  // Preview otomatis cicilan per bulan di modal
  const previewCicilanPerBulan = useMemo(() => {
    const total = Number(fTotal) || 0;
    const dp = Math.max(0, Number(fDp) || 0);
    const tenor = Math.max(1, Math.floor(Number(fTenor) || 1));
    if (total <= dp) return 0;
    return Math.round((total - dp) / tenor);
  }, [fTotal, fDp, fTenor]);

  const openCreateModal = useCallback(
    (prefillTotal?: number) => {
      setEditing(null);
      setFNama('');
      setFTotal(prefillTotal && prefillTotal > 0 ? String(Math.round(prefillTotal)) : '');
      setFDp('0');
      setFTenor('12');
      setFJatuhTempo(getTodayYmd());
      setFDompetId(wallets[0]?.id || '');
      setFormOpen(true);
    },
    [wallets]
  );

  useEffect(() => {
    if (formOpen && !fDompetId && wallets.length > 0) {
      setFDompetId(wallets[0].id);
    }
  }, [formOpen, fDompetId, wallets]);

  // Tangkap nominal dari halaman Kalkulator
  useEffect(() => {
    const fromCalc = consumeCalculatorPrefill('cicilan');
    if (fromCalc !== null) {
      openCreateModal(fromCalc);
    }
  }, [consumeCalculatorPrefill, openCreateModal]);

  const openEditModal = (c: Cicilan) => {
    setEditing(c);
    setFNama(c.namaCicilan);
    setFTotal(String(c.totalHarga));
    setFDp(String(c.dp));
    setFTenor(String(c.tenor));
    setFJatuhTempo(c.tanggalJatuhTempo);
    setFDompetId(c.dompetDefaultId || wallets[0]?.id || '');
    setFormOpen(true);
  };

  const openPayModal = (c: Cicilan) => {
    setPayTarget(c);
    setPayDompetId(c.dompetDefaultId || wallets[0]?.id || '');
    setPayTanggal(getTodayYmd());
  };

  const handleSaveCicilan = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(fTotal);
    const dp = Math.max(0, Number(fDp) || 0);
    const tenor = Math.floor(Number(fTenor));

    if (!fNama.trim()) {
      showToast('Nama cicilan wajib diisi.', 'error');
      return;
    }
    if (!total || total <= 0) {
      showToast('Total harga cicilan harus lebih dari 0.', 'error');
      return;
    }
    if (dp >= total) {
      showToast('DP harus lebih kecil dari Total Harga.', 'error');
      return;
    }
    if (!tenor || tenor < 1) {
      showToast('Tenor minimal 1 bulan.', 'error');
      return;
    }
    if (!editing && dp > 0 && !fDompetId) {
      showToast('Pilih dompet sumber untuk pembayaran DP.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        namaCicilan: fNama.trim(),
        totalHarga: total,
        dp,
        tenor,
        tanggalJatuhTempo: fJatuhTempo,
        dompetDefaultId: fDompetId,
        profilNama: activeProfile?.nama || 'Keluarga'
      };
      if (editing) {
        await gasApi.updateCicilan({ id: editing.id, ...payload });
        showToast('Cicilan "' + fNama.trim() + '" diperbarui.');
      } else {
        await gasApi.createCicilan(payload);
        showToast(
          dp > 0
            ? 'Cicilan dibuat & DP otomatis tercatat sebagai pengeluaran!'
            : 'Cicilan baru berhasil ditambahkan.'
        );
      }
      setFormOpen(false);
      await invalidateAndRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan cicilan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCicilan = async (c: Cicilan) => {
    if (!window.confirm('Hapus data cicilan "' + c.namaCicilan + '"?')) return;
    try {
      await gasApi.deleteCicilan(c.id);
      showToast('Cicilan "' + c.namaCicilan + '" dihapus.');
      await invalidateAndRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus cicilan.', 'error');
    }
  };

  const handleConfirmPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    if (!payDompetId) {
      showToast('Pilih dompet sumber pembayaran.', 'error');
      return;
    }

    setPaying(true);
    try {
      await gasApi.bayarCicilan({
        id: payTarget.id,
        dompetId: payDompetId,
        tanggal: payTanggal,
        profilNama: activeProfile?.nama || 'Keluarga'
      });
      const willBeLunas = payTarget.sudahBayarBulan + 1 >= payTarget.tenor;
      setPayTarget(null);
      showToast(
        willBeLunas
          ? 'Selamat! Cicilan "' + payTarget.namaCicilan + '" kini berstatus LUNAS!'
          : 'Pembayaran cicilan berhasil! Otomatis masuk pengeluaran & memotong saldo.'
      );
      await invalidateAndRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses pembayaran cicilan.', 'error');
    } finally {
      setPaying(false);
    }
  };

  const nextPayAmount = useMemo(() => {
    if (!payTarget) return 0;
    const isLast = payTarget.sudahBayarBulan + 1 >= payTarget.tenor;
    return isLast ? payTarget.sisaBayar : Math.min(payTarget.cicilanPerBulan, payTarget.sisaBayar);
  }, [payTarget]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Cicilan</h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Hitung angsuran otomatis, bayar satu klik, & pantau hingga status LUNAS
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreateModal()}
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white"
        >
          <Plus className="w-4 h-4" /> Tambah Cicilan
        </button>
      </div>

      {/* 2-Column Summary */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="card-surface rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-slate-400">Total Sisa Cicilan</span>
            <CreditCard className="w-4 h-4 text-rose-400 shrink-0" />
          </div>
          <p className="text-base sm:text-2xl font-extrabold text-white break-words">
            {formatRupiah(summary.totalSisa)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">{summary.aktifCount} cicilan aktif</p>
        </div>

        <div className="card-surface rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-slate-400">Beban / Bulan</span>
            <CalendarClock className="w-4 h-4 text-violet-400 shrink-0" />
          </div>
          <p className="text-base sm:text-2xl font-extrabold text-violet-300 break-words">
            {formatRupiah(summary.bebanBulanan)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Total angsuran rutin aktif</p>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(['Semua', 'Berjalan', 'LUNAS'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={
              'px-4 py-2 rounded-full text-xs font-bold shrink-0 transition ' +
              (statusFilter === st
                ? 'bg-white text-obsidian-950 shadow'
                : 'bg-obsidian-850 text-slate-400 hover:text-white border border-white/10')
            }
          >
            {st}
          </button>
        ))}
      </div>

      {/* Cicilan Cards */}
      {filteredList.length === 0 ? (
        <div className="card-surface rounded-3xl p-10 text-center">
          <CreditCard className="w-10 h-10 text-violet-400/60 mx-auto mb-3" />
          <p className="text-sm font-bold text-white">Belum ada data cicilan</p>
          <p className="text-xs text-slate-400 mt-1">
            Tambahkan cicilan agar jatuh tempo & pengeluaran bulanan tercatat otomatis.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredList.map((c) => {
            const isLunas = c.status === 'LUNAS' || c.progressPct >= 100;
            const days = getDaysUntilDue(c.tanggalJatuhTempo);
            const dueBadgeText = isLunas
              ? 'LUNAS'
              : days < 0
              ? 'Lewat ' + Math.abs(days) + ' hr'
              : days === 0
              ? 'Jatuh tempo hari ini'
              : days + ' hari lagi';
            const dueBadgeClass = isLunas
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              : days < 0
              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
              : days <= 5
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              : 'bg-violet-500/20 text-violet-200 border-violet-400/35';

            return (
              <div
                key={c.id}
                className={
                  'card-surface rounded-3xl p-5 flex flex-col justify-between gap-4 border transition ' +
                  (isLunas ? 'border-emerald-500/30' : 'border-white/10 hover:border-violet-400/35')
                }
              >
                <div className="space-y-4">
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-extrabold text-white leading-snug break-words">
                          {c.namaCicilan}
                        </h3>
                        <span
                          className={'px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ' + dueBadgeClass}
                        >
                          {dueBadgeText}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {isLunas
                          ? 'Seluruh angsuran telah selesai'
                          : 'Jatuh tempo berikutnya: ' + formatDateId(c.tanggalJatuhTempo)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="p-2 rounded-xl bg-white/5 text-slate-300 hover:bg-violet-500/20 hover:text-white transition"
                        aria-label={'Edit ' + c.namaCicilan}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCicilan(c)}
                        className="p-2 rounded-xl bg-white/5 text-slate-300 hover:bg-rose-500/20 hover:text-rose-300 transition"
                        aria-label={'Hapus ' + c.namaCicilan}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Key Numbers Grid */}
                  <div className="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-obsidian-950/70 border border-white/5">
                    <div>
                      <p className="text-[10px] text-slate-400">Cicilan / Bulan</p>
                      <p className="text-sm font-extrabold text-violet-300 mt-0.5 break-words">
                        {formatRupiah(c.cicilanPerBulan)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Tenor</p>
                      <p className="text-sm font-extrabold text-white mt-0.5">
                        {c.sudahBayarBulan} / {c.tenor} bulan
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Total Harga</p>
                      <p className="text-xs font-bold text-slate-200 mt-0.5 break-words">
                        {formatRupiah(c.totalHarga)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">DP Dibayar</p>
                      <p className="text-xs font-bold text-slate-200 mt-0.5 break-words">
                        {formatRupiah(c.dp)}
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">
                        Terbayar: <strong className="text-white">{formatRupiah(c.totalTerbayar)}</strong>
                      </span>
                      <span className={isLunas ? 'font-extrabold text-emerald-400' : 'font-extrabold text-violet-300'}>
                        {c.progressPct}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={
                          'h-full rounded-full transition-all ' +
                          (isLunas
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                            : 'bg-gradient-to-r from-violet-500 to-fuchsia-500')
                        }
                        style={{ width: c.progressPct + '%' }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {isLunas ? 'Sisa kewajiban: Rp 0' : 'Sisa pelunasan: ' + formatRupiah(c.sisaBayar)}
                    </p>
                  </div>
                </div>

                {/* Pay Button or LUNAS Badge */}
                {isLunas ? (
                  <div className="w-full py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-extrabold inline-flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> STATUS: LUNAS
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => openPayModal(c)}
                    className="w-full btn-primary py-3 rounded-2xl text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <Wallet className="w-4 h-4" /> Bayar Angsuran ke-{c.sudahBayarBulan + 1}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Cicilan */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Cicilan' : 'Tambah Cicilan Baru'}
        subtitle="Cicilan/bulan dihitung otomatis dengan rumus (Total − DP) ÷ Tenor"
      >
        <form onSubmit={handleSaveCicilan} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nama Cicilan</label>
            <input
              type="text"
              value={fNama}
              onChange={(e) => setFNama(e.target.value)}
              placeholder="Misal: Motor Harian, KPR Rumah, Laptop Kerja"
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Total Harga (Rp)</label>
              <input
                type="number"
                min="1"
                value={fTotal}
                onChange={(e) => setFTotal(e.target.value)}
                placeholder="12000000"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm font-bold text-white focus:outline-none focus:border-violet-400"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">DP / Uang Muka (Rp)</label>
              <input
                type="number"
                min="0"
                value={fDp}
                onChange={(e) => setFDp(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Tenor (Bulan)</label>
              <input
                type="number"
                min="1"
                max="360"
                value={fTenor}
                onChange={(e) => setFTenor(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Tanggal Jatuh Tempo</label>
              <input
                type="date"
                value={fJatuhTempo}
                onChange={(e) => setFJatuhTempo(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Dompet Sumber (untuk DP & default pembayaran)
            </label>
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

          {/* Live Automatic Preview */}
          <div className="p-3.5 rounded-2xl bg-violet-600/15 border border-violet-400/30 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs text-violet-200">Estimasi Cicilan / Bulan</span>
              <span className="text-base font-extrabold text-white">
                {formatRupiah(previewCicilanPerBulan)}
              </span>
            </div>
            {!editing && Number(fDp) > 0 && (
              <p className="text-[11px] text-violet-200/85">
                DP sebesar {formatRupiah(Number(fDp))} akan otomatis dicatat ke Pengeluaran & memotong saldo dompet.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full btn-primary py-3 rounded-xl text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Cicilan'}
          </button>
        </form>
      </Modal>

      {/* Modal Konfirmasi Bayar Cicilan */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="Bayar Cicilan"
        subtitle="Otomatis masuk ke Pengeluaran & mengurangi saldo dompet sumber"
      >
        {payTarget && (
          <form onSubmit={handleConfirmPay} className="space-y-4">
            <div className="p-4 rounded-2xl bg-obsidian-950 border border-white/10 space-y-1.5">
              <p className="text-xs text-slate-400">
                {payTarget.namaCicilan} — Angsuran ke-{payTarget.sudahBayarBulan + 1} dari {payTarget.tenor}
              </p>
              <p className="text-2xl font-extrabold text-white">{formatRupiah(nextPayAmount)}</p>
              {payTarget.sudahBayarBulan + 1 >= payTarget.tenor && (
                <p className="text-xs font-semibold text-emerald-400">
                  Angsuran terakhir! Status cicilan akan otomatis menjadi LUNAS.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Bayar dari Dompet</label>
              <select
                value={payDompetId}
                onChange={(e) => setPayDompetId(e.target.value)}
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
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Tanggal Bayar</label>
              <input
                type="date"
                value={payTanggal}
                onChange={(e) => setPayTanggal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                required
              />
            </div>

            <button
              type="submit"
              disabled={paying}
              className="w-full btn-primary py-3 rounded-xl text-sm font-bold text-white disabled:opacity-50"
            >
              {paying ? 'Memproses Pembayaran...' : 'Konfirmasi Bayar ' + formatRupiah(nextPayAmount)}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};
