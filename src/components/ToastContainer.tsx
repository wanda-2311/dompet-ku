import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useFinance();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
      {toasts.map((toast) => {
        const isErr = toast.type === 'error';
        const isInfo = toast.type === 'info';
        const borderClass = isErr
          ? 'border-rose-500/40 bg-obsidian-900/95'
          : isInfo
          ? 'border-violet-400/40 bg-obsidian-900/95'
          : 'border-emerald-500/40 bg-obsidian-900/95';

        return (
          <div
            key={toast.id}
            className={
              'flex items-start gap-3 px-4 py-3 rounded-2xl border shadow-card backdrop-blur-md transition-all ' +
              borderClass
            }
          >
            {isErr ? (
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            ) : isInfo ? (
              <Info className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            )}
            <p className="text-sm text-slate-100 flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-white transition"
              aria-label="Tutup notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
