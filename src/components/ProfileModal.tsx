import React, { useState } from 'react';
import { Check, Plus, Trash2, User } from 'lucide-react';
import { Modal } from './Modal';
import { useFinance } from '../context/FinanceContext';
import { gasApi } from '../services/api';
import { getInitials } from '../utils/format';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

const AVATAR_COLORS = ['#8B5CF6', '#D946EF', '#10B981', '#06B6D4', '#F59E0B', '#F43F5E'];

export const ProfileModal: React.FC<ProfileModalProps> = ({ open, onClose }) => {
  const { bootstrap, activeProfile, setActiveProfileId, invalidateAndRefresh, showToast, confirmAction } =
    useFinance();
  const [nama, setNama] = useState('');
  const [peran, setPeran] = useState('Anggota Keluarga');
  const [warna, setWarna] = useState(AVATAR_COLORS[0]);
  const [submitting, setSubmitting] = useState(false);

  const profiles = bootstrap?.profil || [];

  const handleAddProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) return;
    setSubmitting(true);
    try {
      await gasApi.createProfil({
        nama: nama.trim(),
        peran: peran.trim() || 'Anggota Keluarga',
        warnaAvatar: warna
      });
      setNama('');
      setPeran('Anggota Keluarga');
      await invalidateAndRefresh();
      showToast('Profil pencatat berhasil ditambahkan.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah profil.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    const ok = await confirmAction({
      title: 'Nonaktifkan Profil?',
      message: 'Profil "' + name + '" akan dinonaktifkan dari daftar pencatat keluarga.',
      note: 'Riwayat transaksi lama yang dicatat oleh profil ini tetap tersimpan aman.',
      confirmLabel: 'Ya, Nonaktifkan',
      tone: 'warning'
    });
    if (!ok) return;
    setSubmitting(true);
    try {
      await gasApi.deleteProfil(id);
      await invalidateAndRefresh();
      showToast('Profil "' + name + '" dinonaktifkan.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus profil.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Profil Pencatat Keluarga"
      subtitle="Pilih siapa yang sedang mencatat keuangan saat ini"
    >
      <div className="space-y-5">
        <div className="space-y-2">
          {profiles.map((p) => {
            const isActive = activeProfile?.id === p.id;
            return (
              <div
                key={p.id}
                onClick={() => {
                  setActiveProfileId(p.id);
                  showToast('Profil aktif diganti ke ' + p.nama, 'info');
                  onClose();
                }}
                className={
                  'flex items-center justify-between gap-3 p-3 rounded-2xl border cursor-pointer transition ' +
                  (isActive
                    ? 'bg-violet-600/20 border-violet-400/50'
                    : 'bg-obsidian-950/60 border-white/10 hover:border-violet-400/30')
                }
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0"
                    style={{ backgroundColor: p.warnaAvatar || '#8B5CF6' }}
                  >
                    {getInitials(p.nama)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{p.nama}</p>
                    <p className="text-xs text-slate-400 truncate">{p.peran || 'Anggota Keluarga'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isActive && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-violet-500/25 text-violet-200 border border-violet-400/30">
                      <Check className="w-3 h-3" /> Aktif
                    </span>
                  )}
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(p.id, p.nama);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      aria-label={'Hapus profil ' + p.nama}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddProfile} className="pt-4 border-t border-white/10 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-violet-300 uppercase tracking-wider">
            <User className="w-3.5 h-3.5" /> Tambah Anggota Keluarga
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama (misal: Ayah, Ibu, Kakak)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-400"
              required
            />
            <input
              type="text"
              value={peran}
              onChange={(e) => setPeran(e.target.value)}
              placeholder="Peran (opsional)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-400"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setWarna(c)}
                  className={
                    'w-6 h-6 rounded-full transition ' +
                    (warna === c ? 'ring-2 ring-white ring-offset-2 ring-offset-obsidian-900 scale-110' : '')
                  }
                  style={{ backgroundColor: c }}
                  aria-label={'Pilih warna ' + c}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={submitting || !nama.trim()}
              className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-50"
            >
              <Plus className="w-4 h-4" /> Tambah Profil
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
