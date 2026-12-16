import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

export const ConfirmModal: React.FC = () => {
  const { confirmState, resolveConfirm } = useFinance();

  useEffect(() => {
    if (!confirmState) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') resolveConfirm(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmState, resolveConfirm]);

  if (!confirmState || typeof document === 'undefined') return null;

  const isDanger = confirmState.tone !== 'warning';

  return createPortal(
    <div
      className="fixed inset-0 z-[58] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={() => resolveConfirm(false)}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div
        className="w-full max-w-sm card-surface rounded-3xl border border-violet-400/25 overflow-hidden shadow-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div
              className={
                'w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ' +
                (isDanger
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-400')
              }
            >
              {isDanger ? <Trash2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            </div>
            <button
              type="button"
              onClick={() => resolveConfirm(false)}
              aria-label="Tutup konfirmasi"
              className="p-2 rounded-xl bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h3 id="confirm-modal-title" className="text-base font-extrabold text-white mt-4 leading-snug">
            {confirmState.title}
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
            {confirmState.message}
          </p>

          {confirmState.note && (
            <div className="mt-3 p-3 rounded-2xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-200 leading-relaxed">
              {confirmState.note}
            </div>
          )}
        </div>

        <div className="px-5 pb-5 pt-2 grid grid-cols-2 gap-2.5 safe-bottom">
          <button
            type="button"
            onClick={() => resolveConfirm(false)}
            className="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-bold text-slate-200 transition"
          >
            {confirmState.cancelLabel || 'Batal'}
          </button>
          <button
            type="button"
            onClick={() => resolveConfirm(true)}
            className={
              'py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold text-white transition shadow ' +
              (isDanger
                ? 'bg-gradient-to-r from-rose-600 to-pink-600 hover:brightness-110'
                : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110')
            }
          >
            {confirmState.confirmLabel || 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
