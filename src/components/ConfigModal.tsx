import React, { useEffect, useState } from 'react';
import { CheckCircle2, Link2, ShieldAlert } from 'lucide-react';
import { Modal } from './Modal';
import { getApiConfig, saveLocalApiConfig, gasApi } from '../services/api';
import { useFinance } from '../context/FinanceContext';

export const ConfigModal: React.FC = () => {
  const { configModalOpen, closeConfigModal, refreshAll, showToast } = useFinance();
  const [url, setUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [testing, setTesting] = useState(false);
  const [sourceInfo, setSourceInfo] = useState<'env' | 'local' | 'none'>('none');

  useEffect(() => {
    if (configModalOpen) {
      const cfg = getApiConfig();
      setUrl(cfg.url);
      setApiKey(cfg.apiKey);
      setSourceInfo(cfg.source);
    }
  }, [configModalOpen]);

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      showToast('Masukkan URL Web App Google Apps Script terlebih dahulu.', 'error');
      return;
    }
    setTesting(true);
    try {
      saveLocalApiConfig(url.trim(), apiKey.trim());
      await gasApi.ping();
      await refreshAll();
      showToast('Koneksi Google Apps Script berhasil tersambung!');
      closeConfigModal();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal terhubung ke Apps Script.', 'error');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Modal
      open={configModalOpen}
      onClose={closeConfigModal}
      title="Koneksi Google Apps Script"
      subtitle="Hubungkan DompetKu ke backend Google Sheets Anda"
    >
      <div className="space-y-4">
        {sourceInfo === 'env' && (
          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>
              Koneksi saat ini aktif melalui <strong>Environment Variable Vercel</strong> (<code>VITE_GAS_API_URL</code>).
            </span>
          </div>
        )}

        <form onSubmit={handleSaveAndTest} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              URL Web App Google Apps Script (berakhiran /exec)
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              disabled={sourceInfo === 'env'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-400 disabled:opacity-60"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              API Key Rahasia (Opsional — jika diatur di Script Properties)
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Kosongkan jika tidak memakai API_KEY"
              disabled={sourceInfo === 'env'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-400 disabled:opacity-60"
            />
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-violet-500/10 border border-violet-400/20 text-xs text-slate-300 leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-violet-400" />
            <span>
              Untuk deploy produksi di Vercel, disarankan memasang <code>VITE_GAS_API_URL</code> dan{' '}
              <code>VITE_GAS_API_KEY</code> di <strong>Vercel Project Settings → Environment Variables</strong> agar
              seluruh anggota keluarga otomatis terhubung saat membuka aplikasi.
            </span>
          </div>

          {sourceInfo !== 'env' && (
            <button
              type="submit"
              disabled={testing}
              className="w-full btn-primary inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white disabled:opacity-50"
            >
              <Link2 className="w-4 h-4" />
              {testing ? 'Menguji Koneksi...' : 'Simpan & Tes Koneksi'}
            </button>
          )}
        </form>
      </div>
    </Modal>
  );
};
