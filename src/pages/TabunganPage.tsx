import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Pencil,
  PiggyBank,
  Plus,
  ShieldCheck,
  Trash2,
  Wallet
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { gasApi } from '../services/api';
import { Tabungan } from '../types/finance';
import { formatRupiah, getTodayYmd } from '../utils/format';
import { Modal } from '../components/Modal';

export const TabunganPage: React.FC = () => {
  const {
    bootstrap,
    activeProfile,
    invalidateAndRefresh,
    consumeCalculatorPrefill,
    showToast
  } = useFinance();

  const [tabFilter, setTabFilter] = useState<'Semua' | 'Tabungan' | 'Dana Darurat'>('Semua');

  // Create/Edit Target Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Tabungan | null>(null);
  const [fNama, setFNama] = useState('');
  const [fJenis, setFJenis] = useState<'Tabungan' | 'Dana Darurat'>('Tabungan');
  const [fTarget, setFTarget] = useState('');
  const [fTerkumpul, setFTerkumpul] = useState('0');
  const [fCatatan, setFCatatan] = useState('');
  const [saving, setSaving] = useState(false);

  // Setor Modal
  const [setorOpen, setSetorOpen] = useState(false);
  const [setorTargetId, setSetorTargetId] = useState('');
  const [setorDompetId, setSetorDompetId] = useState('');
  const [setorNominal, setSetorNominal] = useState('');
  const [setorTanggal, setSetorTanggal] = useState(getTodayYmd());
  const [setorCatatan, setSetorCatatan] = useState('');
  const [submittingSetor, setSubmittingSetor] = useState(false);

  const tabunganList = bootstrap?.tabungan || [];
  const wallets = bootstrap?.dompet || [];

  const filteredList = useMemo(() => {
    if (tabFilter === 'Semua') return tabunganList;
    return tabunganList.filter((t) => t.jenis === tabFilter);
  }, [tabunganList, tabFilter]);

  const summary = useMemo(() => {
    let totalTerkumpul = 0;
    let totalTarget = 0;
    let totalDarurat = 0;
    let totalTabunganBiasa = 0;
    tabunganList.forEach((t) => {
      totalTerkumpul += t.terkumpul;
      totalTarget += t.targetNominal;
      if (t.jenis === 'Dana Darurat') totalDarurat += t.terkumpul;
      else totalTabunganBiasa += t.terkumpul;
    });
    const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalTerkumpul / totalTarget) * 100)) : 0;
    return { totalTerkumpul, totalTarget, totalDarurat, totalTabunganBiasa, overallPct };
  }, [tabunganList]);

  const openCreateModal = useCallback((prefillTarget?: number) => {
    setEditing(null);
    setFNama('');
    setFJenis('Tabungan');
    setFTarget(prefillTarget && prefillTarget > 0 ? String(Math.round(prefillTarget)) : '');
    setFTerkumpul('0');
    setFCatatan('');
    setFormOpen(true);
  }, []);

  const openSetorModal = useCallback(
    (targetId: string, prefillNominal?: number) => {
      setSetorTargetId(targetId);
      setSetorDompetId(wallets[0]?.id || '');
      setSetorNominal(prefillNominal && prefillNominal > 0 ? String(Math.round(prefillNominal)) : '');
      setSetorTanggal(getTodayYmd());
      setSetorCatatan('');
      setSetorOpen(true);
    },
    [wallets]
  );

  useEffect(() => {
    if (setorOpen && !setorDompetId && wallets.length > 0) {
      setSetorDompetId(wallets[0].id);
    }
  }, [setorOpen, setorDompetId, wallets]);

  // Tangkap nominal dari Kalkulator
  useEffect(() => {
    const fromCalc = consumeCalculatorPrefill('tabungan');
    if (fromCalc !== null) {
      if (tabunganList.length > 0) {
        const firstActive = tabunganList.find((t) => t.status !== 'Tercapai') || tabunganList[0];
        openSetorModal(firstActive.id, fromCalc);
      } else {
        openCreateModal(fromCalc);
      }
    }
  }, [consumeCalculatorPrefill, tabunganList, openSetorModal, openCreateModal]);

  const openEditModal = (t: Tabungan) => {
    setEditing(t);
    setFNama(t.namaTarget);
    setFJenis(t.jenis);
    setFTarget(String(t.targetNominal));
    setFTerkumpul(String(t.terkumpul));
    setFCatatan(t.catatan);
    setFormOpen(true);
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(fTarget);
    if (!fNama.trim() || !targetNum || targetNum <= 0) {
      showToast('Nama target dan nominal target wajib diisi.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        namaTarget: fNama.trim(),
        jenis: fJenis,
        targetNominal: targetNum,
        terkumpul: Math.max(0, Number(fTerkumpul) || 0),
        catatan: fCatatan.trim()
      };
      if (editing) {
        await gasApi.updateTabungan({ id: editing.id, ...payload });
        showToast('Target "' + fNama.trim() + '" diperbarui.');
      } else {
        await gasApi.createTabungan(payload);
        showToast('Target baru "' + fNama.trim() + '" berhasil dibuat.');
      }
      setFormOpen(false);
      await invalidateAndRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan target.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTarget = async (t: Tabungan) => {
    if (!window.confirm('Hapus target "' + t.namaTarget + '"?')) return;
    try {
      await gasApi.deleteTabungan(t.id);
      showToast('Target "' + t.namaTarget + '" dihapus.');
      await invalidateAndRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus target.', 'error');
    }
  };

  const handleSetorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(setorNominal);
    if (!setorTargetId) {
      showToast('Pilih target tabungan terlebih dahulu.', 'error');
      return;
    }
    if (!setorDompetId) {
      showToast('Pilih dompet sumber setoran.', 'error');
      return;
    }
    if (!num || num <= 0) {
      showToast('Nominal setoran wajib lebih dari 0.', 'error');
      return;
    }

    setSubmittingSetor(true);
    try {
      await gasApi.setorTabungan({
        id: setorTargetId,
        dompetId: setorDompetId,
        nominal: num,
        tanggal: setorTanggal,
        catatan: setorCatatan.trim(),
        profilNama: activeProfile?.nama || 'Keluarga'
      });
      setSetorOpen(false);
      showToast('Setoran berhasil! Saldo dompet sumber otomatis terpotong.');
      await invalidateAndRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses setoran.', 'error');
    } finally {
      setSubmittingSetor(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            Tabungan & Dana Darurat
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Pantau target terkumpul otomatis & setor langsung dari dompet Anda
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreateModal()}
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white"
        >
          <Plus className="w-4 h-4" /> Target Baru
        </button>
      </div>

      {/* 2-Column Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="card-surface rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-slate-400">Total Terkumpul</span>
            <PiggyBank className="w-4 h-4 text-violet-400 shrink-0" />
          </div>
          <p className="text-base sm:text-2xl font-extrabold text-white break-words">
            {formatRupiah(summary.totalTerkumpul)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            dari target {formatRupiah(summary.totalTarget)}
          </p>
        </div>

        <div className="card-surface rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-slate-400">Progress Otomatis</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <p className="text-base sm:text-2xl font-extrabold text-violet-300">{summary.overallPct}%</p>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden mt-2.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all"
              style={{ width: summary.overallPct + '%' }}
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(['Semua', 'Tabungan', 'Dana Darurat'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setTabFilter(tab)}
            className={
              'px-4 py-2 rounded-full text-xs font-bold shrink-0 transition ' +
              (tabFilter === tab
                ? 'bg-white text-obsidian-950 shadow'
                : 'bg-obsidian-850 text-slate-400 hover:text-white border border-white/10')
            }
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Cards Grid */}
      {filteredList.length === 0 ? (
        <div className="card-surface rounded-3xl p-10 text-center">
          <PiggyBank className="w-10 h-10 text-violet-400/60 mx-auto mb-3" />
          <p className="text-sm font-bold text-white">Belum ada target di kategori ini</p>
          <p className="text-xs text-slate-400 mt-1">
            Buat target Tabungan atau Dana Darurat pertama keluarga Anda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredList.map((item) => {
            const isDarurat = item.jenis === 'Dana Darurat';
            const isDone = item.progressPct >= 100 || item.status === 'Tercapai';
            const sisa = Math.max(0, item.targetNominal - item.terkumpul);

            return (
              <div
                key={item.id}
                className="card-surface rounded-3xl p-5 flex flex-col justify-between gap-4 border border-white/10 hover:border-violet-400/35 transition"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={
                          'w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ' +
                          (isDarurat
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-violet-500/20 text-violet-300')
                        }
                      >
                        {isDarurat ? <ShieldCheck className="w-5 h-5" /> : <PiggyBank className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold text-white leading-snug break-words">
                          {item.namaTarget}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span
                            className={
                              'px-2 py-0.5 rounded-full text-[10px] font-bold ' +
                              (isDarurat
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-violet-500/15 text-violet-200')
                            }
                          >
                            {item.jenis}
                          </span>
                          {isDone && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" /> Tercapai
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="p-2 rounded-xl bg-white/5 text-slate-300 hover:bg-violet-500/20 hover:text-white transition"
                        aria-label={'Edit ' + item.namaTarget}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTarget(item)}
                        className="p-2 rounded-xl bg-white/5 text-slate-300 hover:bg-rose-500/20 hover:text-rose-300 transition"
                        aria-label={'Hapus ' + item.namaTarget}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {item.catatan && (
                    <p className="text-xs text-slate-400 mt-3 leading-relaxed break-words">{item.catatan}</p>
                  )}

                  {/* Progress Display */}
                  <div className="mt-4 space-y-2">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-slate-400">Terkumpul</p>
                        <p className="text-lg font-extrabold text-white break-words">
                          {formatRupiah(item.terkumpul)}
                        </p>
                      </div>
                      <span className="text-xl font-extrabold text-violet-300">{item.progressPct}%</span>
                    </div>

                    <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={
                          'h-full rounded-full transition-all ' +
                          (isDarurat
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                            : 'bg-gradient-to-r from-violet-500 to-fuchsia-500')
                        }
                        style={{ width: item.progressPct + '%' }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
                      <span>Target: {formatRupiah(item.targetNominal)}</span>
                      <span>{sisa > 0 ? 'Kurang: ' + formatRupiah(sisa) : 'Target terpenuhi'}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openSetorModal(item.id)}
                  className="w-full btn-primary py-2.5 rounded-2xl text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
                >
                  <Wallet className="w-4 h-4" /> + Setor Dana
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Target */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Target Tabungan' : 'Buat Target Baru'}
        subtitle="Tentukan target tabungan atau dana darurat keluarga"
      >
        <form onSubmit={handleSaveTarget} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-obsidian-950 border border-white/10">
            <button
              type="button"
              onClick={() => setFJenis('Tabungan')}
              className={
                'py-2.5 rounded-xl text-xs font-bold transition ' +
                (fJenis === 'Tabungan'
                  ? 'bg-violet-600/30 text-white border border-violet-400/40'
                  : 'text-slate-400 hover:text-white')
              }
            >
              Tabungan
            </button>
            <button
              type="button"
              onClick={() => setFJenis('Dana Darurat')}
              className={
                'py-2.5 rounded-xl text-xs font-bold transition ' +
                (fJenis === 'Dana Darurat'
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-white')
              }
            >
              Dana Darurat
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nama Target</label>
            <input
              type="text"
              value={fNama}
              onChange={(e) => setFNama(e.target.value)}
              placeholder="Misal: Dana Darurat 6 Bulan, Liburan, Renovasi"
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Target Nominal (Rp)</label>
              <input
                type="number"
                min="1"
                value={fTarget}
                onChange={(e) => setFTarget(e.target.value)}
                placeholder="10000000"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm font-bold text-white focus:outline-none focus:border-violet-400"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Sudah Terkumpul Awal (Rp)
              </label>
              <input
                type="number"
                min="0"
                value={fTerkumpul}
                onChange={(e) => setFTerkumpul(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Catatan (Opsional)</label>
            <input
              type="text"
              value={fCatatan}
              onChange={(e) => setFCatatan(e.target.value)}
              placeholder="Misal: Disimpan di rekening khusus"
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full btn-primary py-3 rounded-xl text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Target'}
          </button>
        </form>
      </Modal>

      {/* Modal Setor Dana (Otomatis Potong Saldo Dompet) */}
      <Modal
        open={setorOpen}
        onClose={() => setSetorOpen(false)}
        title="Setor Tabungan / Dana Darurat"
        subtitle="Nominal setoran otomatis memotong saldo dompet sumber & masuk riwayat Transaksi"
      >
        <form onSubmit={handleSetorSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Tujuan Target</label>
            <select
              value={setorTargetId}
              onChange={(e) => setSetorTargetId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
              required
            >
              {tabunganList.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.namaTarget} ({t.jenis} • {t.progressPct}%)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nominal Setoran (Rp)</label>
            <input
              type="number"
              min="1"
              value={setorNominal}
              onChange={(e) => setSetorNominal(e.target.value)}
              placeholder="Contoh: 500000"
              className="w-full px-4 py-3 rounded-xl bg-obsidian-950 border border-white/10 text-lg font-extrabold text-white focus:outline-none focus:border-violet-400"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Ambil dari Dompet</label>
              <select
                value={setorDompetId}
                onChange={(e) => setSetorDompetId(e.target.value)}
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
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Tanggal Setor</label>
              <input
                type="date"
                value={setorTanggal}
                onChange={(e) => setSetorTanggal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Catatan (Opsional)</label>
            <input
              type="text"
              value={setorCatatan}
              onChange={(e) => setSetorCatatan(e.target.value)}
              placeholder="Misal: Sisihan gaji bulan ini"
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
            />
          </div>

          <button
            type="submit"
            disabled={submittingSetor}
            className="w-full btn-primary py-3 rounded-xl text-sm font-bold text-white disabled:opacity-50"
          >
            {submittingSetor ? 'Memproses Setoran...' : 'Konfirmasi Setor & Potong Saldo'}
          </button>
        </form>
      </Modal>
    </div>
  );
};
