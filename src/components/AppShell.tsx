import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Home,
  ArrowUpDown,
  Calculator,
  PiggyBank,
  CreditCard,
  RefreshCw,
  Settings,
  Wallet,
  ChevronDown,
  AlertTriangle
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { getInitials } from '../utils/format';
import { ProfileModal } from './ProfileModal';
import { ConfigModal } from './ConfigModal';
import { ConfirmModal } from './ConfirmModal';
import { ToastContainer } from './ToastContainer';

const NAV_ITEMS = [
  { to: '/', label: 'Beranda', icon: Home },
  { to: '/transaksi', label: 'Transaksi', icon: ArrowUpDown },
  { to: '/kalkulator', label: 'Kalkulator', icon: Calculator },
  { to: '/tabungan', label: 'Tabungan', icon: PiggyBank },
  { to: '/cicilan', label: 'Cicilan', icon: CreditCard }
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeProfile,
    refreshAll,
    syncing,
    loading,
    isConfigured,
    error,
    openConfigModal,
    showToast
  } = useFinance();
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();

  const handleRefresh = async () => {
    await refreshAll();
    showToast('Data berhasil disinkronkan dari Google Sheets.', 'info');
  };

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Decorative subtle radial glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-28 -right-20 w-80 h-80 rounded-full bg-violet-600/15 blur-3xl" />
        <div className="absolute bottom-16 -left-24 w-72 h-72 rounded-full bg-fuchsia-600/10 blur-3xl" />
      </div>

      {/* Desktop Left Sidebar (>= 1024px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30 bg-obsidian-900/95 border-r border-white/10 backdrop-blur-xl px-4 py-6">
        <div className="flex items-center gap-3 px-2 mb-7">
          <div className="w-10 h-10 rounded-2xl card-hero-purple flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-white leading-none">DompetKu</h1>
            <p className="text-[11px] text-violet-300/80 mt-1">Keuangan Keluarga</p>
          </div>
        </div>

        {/* Profile Card */}
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="flex items-center justify-between gap-2.5 p-3 mb-6 rounded-2xl bg-obsidian-850 border border-white/10 hover:border-violet-400/40 transition text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs text-white shrink-0"
              style={{ backgroundColor: activeProfile?.warnaAvatar || '#8B5CF6' }}
            >
              {getInitials(activeProfile?.nama || 'DK')}
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-400 leading-none">Pencatat aktif</p>
              <p className="text-sm font-bold text-white truncate mt-1">
                {activeProfile?.nama || 'Pilih Profil'}
              </p>
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        {/* Sidebar Navigation */}
        <nav className="flex-1 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  'flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold transition-all ' +
                  (isActive
                    ? 'bg-violet-600/25 text-white border border-violet-400/35 shadow-glow'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent')
                }
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer Actions */}
        <div className="pt-4 mt-4 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={syncing || loading}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 transition disabled:opacity-50"
          >
            <RefreshCw className={'w-3.5 h-3.5 ' + (syncing ? 'animate-spin text-violet-400' : '')} />
            {syncing ? 'Menyinkronkan...' : 'Refresh Data'}
          </button>
          <button
            type="button"
            onClick={openConfigModal}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-white/5 transition"
          >
            <Settings className="w-3.5 h-3.5" />
            Koneksi Google Sheet
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 flex flex-col lg:pl-64 min-h-screen">
        {/* Mobile Top Header (< 1024px) */}
        <header className="lg:hidden sticky top-0 z-30 bg-obsidian-950/85 backdrop-blur-xl border-b border-white/5 px-4 py-3">
          <div className="flex items-center justify-between gap-3 max-w-2xl mx-auto">
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="flex items-center gap-2.5 min-w-0 text-left"
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs text-white shrink-0 ring-2 ring-violet-400/30"
                style={{ backgroundColor: activeProfile?.warnaAvatar || '#8B5CF6' }}
              >
                {getInitials(activeProfile?.nama || 'DK')}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-white truncate flex items-center gap-1">
                  Hi, {activeProfile?.nama || 'DompetKu'}
                  <ChevronDown className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                </p>
                <p className="text-[11px] text-slate-400 truncate">Selamat datang kembali</p>
              </div>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={syncing || loading}
                aria-label="Refresh data"
                className="w-9 h-9 rounded-full bg-violet-600/25 border border-violet-400/30 flex items-center justify-center text-violet-200 hover:bg-violet-600/40 transition"
              >
                <RefreshCw className={'w-4 h-4 ' + (syncing ? 'animate-spin' : '')} />
              </button>
              <button
                type="button"
                onClick={openConfigModal}
                aria-label="Pengaturan koneksi"
                className="w-9 h-9 rounded-full bg-violet-600/25 border border-violet-400/30 flex items-center justify-center text-violet-200 hover:bg-violet-600/40 transition"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Connection Warning Banner if backend URL not yet set */}
        {!isConfigured && location.pathname !== '/kalkulator' && (
          <div className="px-4 pt-4 max-w-6xl w-full mx-auto">
            <div className="card-surface rounded-3xl p-4 sm:p-5 border border-amber-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold text-white">Backend Google Apps Script Belum Terhubung</h2>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Pasang <code>VITE_GAS_API_URL</code> di Vercel Environment Variables atau masukkan URL Web App
                    Apps Script Anda lewat tombol di samping untuk mulai mencatat ke Google Sheets.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openConfigModal}
                className="btn-primary px-4 py-2.5 rounded-xl text-xs font-bold text-white shrink-0"
              >
                Hubungkan Sekarang
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="px-4 pt-4 max-w-6xl w-full mx-auto">
            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200 flex items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                onClick={handleRefresh}
                className="px-3 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 font-semibold shrink-0"
              >
                Coba Lagi
              </button>
            </div>
          </div>
        )}

        {/* Routed Page Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6 pb-28 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Fixed Bottom Navigation Bar (Mobile & Tablet < 1024px) */}
      <nav
        aria-label="Navigasi Utama"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pt-2 safe-bottom bg-obsidian-950/95 backdrop-blur-xl border-t border-white/10"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  'flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all ' +
                  (isActive
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-200')
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={
                        'w-10 h-8 rounded-xl flex items-center justify-center transition-all ' +
                        (isActive
                          ? 'bg-gradient-to-tr from-violet-600 to-fuchsia-500 shadow-glow text-white'
                          : 'bg-transparent')
                      }
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span
                      className={
                        'text-[10px] mt-1 font-semibold tracking-tight ' +
                        (isActive ? 'text-violet-200' : 'text-slate-400')
                      }
                    >
                      {item.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
      <ConfigModal />
      <ConfirmModal />
      <ToastContainer />
    </div>
  );
};
