import React, { useMemo, useState } from 'react';
import { MonthlySeriesPoint } from '../types/finance';
import { formatCompactRupiah, formatRupiah } from '../utils/format';

interface WaveStatsChartProps {
  series: MonthlySeriesPoint[];
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  pemasukanBulan: number;
  pengeluaranBulan: number;
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return 'M ' + points[0].x + ' ' + points[0].y;

  let d = 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = (p0.x + p1.x) / 2;
    d +=
      ' C ' +
      midX.toFixed(1) +
      ' ' +
      p0.y.toFixed(1) +
      ', ' +
      midX.toFixed(1) +
      ' ' +
      p1.y.toFixed(1) +
      ', ' +
      p1.x.toFixed(1) +
      ' ' +
      p1.y.toFixed(1);
  }
  return d;
}

export const WaveStatsChart: React.FC<WaveStatsChartProps> = ({
  series,
  selectedMonth,
  onSelectMonth,
  pemasukanBulan,
  pengeluaranBulan
}) => {
  const [mode, setMode] = useState<'pengeluaran' | 'pemasukan'>('pengeluaran');

  const safeSeries = useMemo(() => {
    if (series && series.length > 0) return series;
    return [
      { month: selectedMonth, label: 'Bln', pemasukan: 0, pengeluaran: 0, net: 0 }
    ];
  }, [series, selectedMonth]);

  const activeIdx = useMemo(() => {
    const idx = safeSeries.findIndex((s) => s.month === selectedMonth);
    return idx >= 0 ? idx : safeSeries.length - 1;
  }, [safeSeries, selectedMonth]);

  const values = safeSeries.map((s) => (mode === 'pengeluaran' ? s.pengeluaran : s.pemasukan));
  const maxVal = Math.max(...values, 1);

  const width = 340;
  const height = 116;
  const padX = 16;
  const padTop = 18;
  const padBottom = 16;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const coords = safeSeries.map((_, i) => {
    const x = safeSeries.length === 1 ? width / 2 : padX + (plotW * i) / (safeSeries.length - 1);
    const ratio = values[i] / maxVal;
    const y = padTop + plotH - ratio * plotH;
    return { x, y };
  });

  const linePath = buildSmoothPath(coords);
  const areaPath =
    coords.length > 0
      ? linePath +
        ' L ' +
        coords[coords.length - 1].x.toFixed(1) +
        ' ' +
        height +
        ' L ' +
        coords[0].x.toFixed(1) +
        ' ' +
        height +
        ' Z'
      : '';

  const activePoint = coords[activeIdx] || coords[0];
  const activeValue = values[activeIdx] || 0;
  const prevValue = activeIdx > 0 ? values[activeIdx - 1] : 0;
  const diff = activeValue - prevValue;

  // Rasio pengeluaran terhadap pemasukan untuk circular ring
  const ratioPct =
    pemasukanBulan > 0
      ? Math.min(100, Math.round((pengeluaranBulan / pemasukanBulan) * 100))
      : pengeluaranBulan > 0
      ? 100
      : 0;
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - ratioPct / 100);

  return (
    <div className="card-surface rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-white">Statistik Keuangan</h3>
          <p className="text-xs text-slate-400">Tren 6 bulan terakhir</p>
        </div>
        <div className="inline-flex rounded-full bg-obsidian-950/90 p-1 border border-white/10">
          <button
            type="button"
            onClick={() => setMode('pengeluaran')}
            className={
              'px-3 py-1 rounded-full text-xs font-semibold transition ' +
              (mode === 'pengeluaran'
                ? 'bg-white text-obsidian-950 shadow-sm'
                : 'text-slate-400 hover:text-white')
            }
          >
            Pengeluaran
          </button>
          <button
            type="button"
            onClick={() => setMode('pemasukan')}
            className={
              'px-3 py-1 rounded-full text-xs font-semibold transition ' +
              (mode === 'pemasukan'
                ? 'bg-white text-obsidian-950 shadow-sm'
                : 'text-slate-400 hover:text-white')
            }
          >
            Pemasukan
          </button>
        </div>
      </div>

      {/* Month pills ala desain referensi */}
      <div className="flex items-center justify-between gap-1.5 overflow-x-auto pb-2 mb-2">
        {safeSeries.map((pt) => {
          const isSelected = pt.month === selectedMonth;
          return (
            <button
              key={pt.month}
              type="button"
              onClick={() => onSelectMonth(pt.month)}
              className={
                'px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition ' +
                (isSelected
                  ? 'bg-white text-obsidian-950 shadow'
                  : 'text-slate-400 hover:text-white hover:bg-white/5')
              }
            >
              {pt.label}
            </button>
          );
        })}
      </div>

      {/* Smooth Wave Chart */}
      <div className="relative w-full">
        <svg viewBox={'0 0 ' + width + ' ' + height} className="w-full h-32 overflow-visible">
          <defs>
            <linearGradient id="waveStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="55%" stopColor="#D946EF" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
            <linearGradient id="waveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A855F7" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0B0A12" stopOpacity="0" />
            </linearGradient>
          </defs>

          {areaPath && <path d={areaPath} fill="url(#waveFill)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="url(#waveStroke)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          )}

          {coords.map((pt, idx) => {
            const isAct = idx === activeIdx;
            return (
              <g
                key={safeSeries[idx].month}
                className="cursor-pointer"
                onClick={() => onSelectMonth(safeSeries[idx].month)}
              >
                <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
                {isAct ? (
                  <>
                    <circle cx={pt.x} cy={pt.y} r="7" fill="#D946EF" fillOpacity="0.28" />
                    <circle cx={pt.x} cy={pt.y} r="4" fill="#FFFFFF" stroke="#A855F7" strokeWidth="2" />
                  </>
                ) : (
                  <circle cx={pt.x} cy={pt.y} r="2.5" fill="#A78BFA" fillOpacity="0.55" />
                )}
              </g>
            );
          })}
        </svg>

        {activePoint && (
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/10 gap-3">
            <div>
              <p className="text-xs text-slate-400">
                {mode === 'pengeluaran' ? 'Pengeluaran' : 'Pemasukan'} bulan terpilih
              </p>
              <p className="text-base sm:text-lg font-bold text-white mt-0.5">
                {formatRupiah(activeValue)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {diff === 0
                  ? 'Sama dengan bulan sebelumnya'
                  : (diff > 0 ? '+' : '-') + formatCompactRupiah(Math.abs(diff)) + ' dibanding bulan lalu'}
              </p>
            </div>

            {/* Circular Progress Ring ala referensi */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="relative w-16 h-16 flex items-center justify-center">
                <svg className="w-16 h-16 -rotate-90" viewBox="0 0 60 60">
                  <defs>
                    <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#E040FB" />
                      <stop offset="100%" stopColor="#7C3AED" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="30"
                    cy="30"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#ringGrad)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xs font-extrabold text-white">{ratioPct}%</span>
                  <span className="text-[9px] text-slate-400">rasio</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
