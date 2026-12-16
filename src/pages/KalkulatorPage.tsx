import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  CreditCard,
  Delete,
  History,
  PiggyBank
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { formatRupiah } from '../utils/format';

type Operator = '+' | '-' | '×' | '÷';

interface CalcHistoryItem {
  expr: string;
  result: number;
}

function compute(a: number, b: number, op: Operator): number {
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      return b === 0 ? 0 : a / b;
  }
}

export const KalkulatorPage: React.FC = () => {
  const { setCalculatorPrefill, showToast } = useFinance();
  const navigate = useNavigate();

  const [display, setDisplay] = useState<string>('0');
  const [storedValue, setStoredValue] = useState<number | null>(null);
  const [operator, setOperator] = useState<Operator | null>(null);
  const [waitingForOperand, setWaitingForOperand] = useState<boolean>(false);
  const [expressionLabel, setExpressionLabel] = useState<string>('');
  const [history, setHistory] = useState<CalcHistoryItem[]>([]);

  const numericValue = Number(display) || 0;

  const inputDigit = useCallback(
    (digit: string) => {
      if (waitingForOperand) {
        setDisplay(digit === '000' ? '0' : digit);
        setWaitingForOperand(false);
        return;
      }
      if (display === '0') {
        setDisplay(digit === '000' ? '0' : digit);
      } else if (display.length < 15) {
        setDisplay(display + digit);
      }
    },
    [display, waitingForOperand]
  );

  const inputDecimal = useCallback(() => {
    if (waitingForOperand) {
      setDisplay('0.');
      setWaitingForOperand(false);
      return;
    }
    if (!display.includes('.')) {
      setDisplay(display + '.');
    }
  }, [display, waitingForOperand]);

  const clearAll = useCallback(() => {
    setDisplay('0');
    setStoredValue(null);
    setOperator(null);
    setWaitingForOperand(false);
    setExpressionLabel('');
  }, []);

  const handleBackspace = useCallback(() => {
    if (waitingForOperand) return;
    if (display.length <= 1) {
      setDisplay('0');
    } else {
      setDisplay(display.slice(0, -1));
    }
  }, [display, waitingForOperand]);

  const handleOperator = useCallback(
    (nextOp: Operator) => {
      const current = Number(display) || 0;
      if (storedValue === null) {
        setStoredValue(current);
        setExpressionLabel(current.toLocaleString('id-ID') + ' ' + nextOp);
      } else if (operator && !waitingForOperand) {
        const res = compute(storedValue, current, operator);
        const rounded = Math.round(res * 100) / 100;
        setStoredValue(rounded);
        setDisplay(String(rounded));
        setExpressionLabel(rounded.toLocaleString('id-ID') + ' ' + nextOp);
      } else {
        setExpressionLabel(storedValue.toLocaleString('id-ID') + ' ' + nextOp);
      }
      setOperator(nextOp);
      setWaitingForOperand(true);
    },
    [display, storedValue, operator, waitingForOperand]
  );

  const handlePercent = useCallback(() => {
    const current = Number(display) || 0;
    if (storedValue !== null && (operator === '+' || operator === '-')) {
      // Misal 200000 - 15% => 15% dari 200000 = 30000
      const pctVal = Math.round(((storedValue * current) / 100) * 100) / 100;
      setDisplay(String(pctVal));
    } else {
      const pctVal = Math.round((current / 100) * 10000) / 10000;
      setDisplay(String(pctVal));
    }
    setWaitingForOperand(false);
  }, [display, storedValue, operator]);

  const handleEquals = useCallback(() => {
    if (storedValue === null || operator === null) return;
    const current = Number(display) || 0;
    if (operator === '÷' && current === 0) {
      showToast('Tidak bisa membagi dengan nol.', 'error');
      return;
    }
    const res = compute(storedValue, current, operator);
    const rounded = Math.round(res * 100) / 100;
    const exprText =
      storedValue.toLocaleString('id-ID') +
      ' ' +
      operator +
      ' ' +
      current.toLocaleString('id-ID');

    setDisplay(String(rounded));
    setExpressionLabel(exprText + ' =');
    setStoredValue(null);
    setOperator(null);
    setWaitingForOperand(true);
    setHistory((prev) => [{ expr: exprText, result: rounded }, ...prev].slice(0, 6));
  }, [display, storedValue, operator, showToast]);

  // Keyboard support untuk Laptop/PC
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        inputDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        inputDecimal();
      } else if (e.key === '+') {
        e.preventDefault();
        handleOperator('+');
      } else if (e.key === '-') {
        e.preventDefault();
        handleOperator('-');
      } else if (e.key === '*') {
        e.preventDefault();
        handleOperator('×');
      } else if (e.key === '/') {
        e.preventDefault();
        handleOperator('÷');
      } else if (e.key === '%') {
        e.preventDefault();
        handlePercent();
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        clearAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inputDigit, inputDecimal, handleOperator, handlePercent, handleEquals, handleBackspace, clearAll]);

  const sendNominalTo = (target: 'transaksi' | 'tabungan' | 'cicilan') => {
    const cleanVal = Math.round(Math.abs(numericValue));
    if (cleanVal <= 0) {
      showToast('Hitung atau masukkan angka lebih dari 0 terlebih dahulu.', 'error');
      return;
    }
    setCalculatorPrefill({
      nominal: cleanVal,
      target,
      timestamp: Date.now()
    });
    if (target === 'transaksi') navigate('/transaksi');
    else if (target === 'tabungan') navigate('/tabungan');
    else navigate('/cicilan');
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Kalkulator</h2>
        <p className="text-xs sm:text-sm text-slate-400">
          Hitung cepat (+ − × ÷ %) lalu langsung pakai hasilnya untuk mengisi nominal
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Calculator Main Card */}
        <div className="lg:col-span-7 card-surface rounded-3xl p-4 sm:p-5 space-y-4">
          {/* Display Screen */}
          <div className="rounded-2xl bg-obsidian-950 border border-white/10 p-4 sm:p-5 text-right min-h-[118px] flex flex-col justify-between">
            <div className="text-xs text-violet-300/85 min-h-[18px] break-all">
              {expressionLabel || 'Siap menghitung'}
            </div>
            <div>
              <p className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight break-all">
                {display}
              </p>
              <p className="text-xs font-semibold text-emerald-400/90 mt-1">
                {formatRupiah(numericValue)}
              </p>
            </div>
          </div>

          {/* Keypad Grid */}
          <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={clearAll}
              className="h-14 sm:h-16 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/25 text-rose-300 font-bold text-base transition active:scale-95"
            >
              AC
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Hapus satu digit"
              className="h-14 sm:h-16 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-bold flex items-center justify-center transition active:scale-95"
            >
              <Delete className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handlePercent}
              className="h-14 sm:h-16 rounded-2xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/25 text-violet-200 font-bold text-lg transition active:scale-95"
            >
              %
            </button>
            <button
              type="button"
              onClick={() => handleOperator('÷')}
              className={
                'h-14 sm:h-16 rounded-2xl font-bold text-xl transition active:scale-95 border ' +
                (operator === '÷' && waitingForOperand
                  ? 'bg-white text-obsidian-950 border-white'
                  : 'bg-violet-600/30 hover:bg-violet-600/45 border-violet-400/35 text-violet-100')
              }
            >
              ÷
            </button>

            {['7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => inputDigit(d)}
                className="h-14 sm:h-16 rounded-2xl bg-obsidian-950 hover:bg-obsidian-800 border border-white/10 text-white font-bold text-xl transition active:scale-95"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('×')}
              className={
                'h-14 sm:h-16 rounded-2xl font-bold text-xl transition active:scale-95 border ' +
                (operator === '×' && waitingForOperand
                  ? 'bg-white text-obsidian-950 border-white'
                  : 'bg-violet-600/30 hover:bg-violet-600/45 border-violet-400/35 text-violet-100')
              }
            >
              ×
            </button>

            {['4', '5', '6'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => inputDigit(d)}
                className="h-14 sm:h-16 rounded-2xl bg-obsidian-950 hover:bg-obsidian-800 border border-white/10 text-white font-bold text-xl transition active:scale-95"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('-')}
              className={
                'h-14 sm:h-16 rounded-2xl font-bold text-xl transition active:scale-95 border ' +
                (operator === '-' && waitingForOperand
                  ? 'bg-white text-obsidian-950 border-white'
                  : 'bg-violet-600/30 hover:bg-violet-600/45 border-violet-400/35 text-violet-100')
              }
            >
              −
            </button>

            {['1', '2', '3'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => inputDigit(d)}
                className="h-14 sm:h-16 rounded-2xl bg-obsidian-950 hover:bg-obsidian-800 border border-white/10 text-white font-bold text-xl transition active:scale-95"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('+')}
              className={
                'h-14 sm:h-16 rounded-2xl font-bold text-xl transition active:scale-95 border ' +
                (operator === '+' && waitingForOperand
                  ? 'bg-white text-obsidian-950 border-white'
                  : 'bg-violet-600/30 hover:bg-violet-600/45 border-violet-400/35 text-violet-100')
              }
            >
              +
            </button>

            <button
              type="button"
              onClick={() => inputDigit('000')}
              className="h-14 sm:h-16 rounded-2xl bg-obsidian-950 hover:bg-obsidian-800 border border-white/10 text-violet-200 font-bold text-base transition active:scale-95"
            >
              000
            </button>
            <button
              type="button"
              onClick={() => inputDigit('0')}
              className="h-14 sm:h-16 rounded-2xl bg-obsidian-950 hover:bg-obsidian-800 border border-white/10 text-white font-bold text-xl transition active:scale-95"
            >
              0
            </button>
            <button
              type="button"
              onClick={inputDecimal}
              className="h-14 sm:h-16 rounded-2xl bg-obsidian-950 hover:bg-obsidian-800 border border-white/10 text-white font-bold text-xl transition active:scale-95"
            >
              .
            </button>
            <button
              type="button"
              onClick={handleEquals}
              className="h-14 sm:h-16 rounded-2xl card-hero-purple text-white font-extrabold text-2xl transition active:scale-95"
            >
              =
            </button>
          </div>
        </div>

        {/* Right Side: Direct Use Nominal & History */}
        <div className="lg:col-span-5 space-y-5">
          <div className="card-surface rounded-3xl p-5 space-y-3.5">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">Gunakan Nominal Ini</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Langsung kirim hasil <strong className="text-violet-300">{formatRupiah(Math.abs(numericValue))}</strong> ke form tujuan
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => sendNominalTo('transaksi')}
                className="w-full btn-primary flex items-center justify-between px-4 py-3.5 rounded-2xl text-sm font-bold text-white"
              >
                <span className="inline-flex items-center gap-2.5">
                  <ArrowUpDown className="w-4 h-4" /> Isi ke Transaksi Baru
                </span>
                <span className="text-xs text-white/80">→</span>
              </button>

              <button
                type="button"
                onClick={() => sendNominalTo('tabungan')}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl bg-obsidian-950 hover:bg-obsidian-800 border border-violet-400/25 text-sm font-bold text-white transition"
              >
                <span className="inline-flex items-center gap-2.5">
                  <PiggyBank className="w-4 h-4 text-emerald-400" /> Setor Tabungan / Darurat
                </span>
                <span className="text-xs text-slate-400">→</span>
              </button>

              <button
                type="button"
                onClick={() => sendNominalTo('cicilan')}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl bg-obsidian-950 hover:bg-obsidian-800 border border-violet-400/25 text-sm font-bold text-white transition"
              >
                <span className="inline-flex items-center gap-2.5">
                  <CreditCard className="w-4 h-4 text-fuchsia-400" /> Isi Total Harga Cicilan
                </span>
                <span className="text-xs text-slate-400">→</span>
              </button>
            </div>
          </div>

          <div className="card-surface rounded-3xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <History className="w-4 h-4 text-violet-300" />
              <h3 className="text-sm font-bold text-white">Riwayat Hitungan</h3>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada riwayat. Tekan = untuk menyimpan hasil sementara di sini.
              </p>
            ) : (
              <div className="space-y-2">
                {history.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setDisplay(String(h.result));
                      setExpressionLabel(h.expr + ' =');
                      setWaitingForOperand(true);
                    }}
                    className="w-full text-left p-3 rounded-2xl bg-obsidian-950/70 hover:bg-obsidian-800 border border-white/5 transition flex items-center justify-between gap-2"
                  >
                    <span className="text-xs text-slate-400 truncate">{h.expr}</span>
                    <span className="text-xs font-extrabold text-violet-200 shrink-0">
                      {formatRupiah(h.result)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
