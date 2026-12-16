import React from 'react';

interface NumericInputProps {
  value: string;
  onChange: (rawDigits: string) => void;
  currency?: boolean;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  maxValue?: number;
  size?: 'md' | 'lg';
  className?: string;
  ariaLabel?: string;
}

function sanitizeDigits(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length > 1) {
    const trimmed = digits.replace(/^0+/, '');
    return trimmed || '0';
  }
  return digits;
}

function formatThousands(digits: string): string {
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChange,
  currency = true,
  placeholder,
  required = false,
  maxLength = 15,
  maxValue,
  size = 'md',
  className = '',
  ariaLabel
}) => {
  const cleanVal = sanitizeDigits(value);
  const displayVal = currency ? formatThousands(cleanVal) : cleanVal;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let next = sanitizeDigits(e.target.value);
    if (next.length > maxLength) {
      next = next.slice(0, maxLength);
    }
    if (maxValue !== undefined && next !== '' && Number(next) > maxValue) {
      next = String(maxValue);
    }
    onChange(next);
  };

  const sizeClass =
    size === 'lg'
      ? (currency ? 'pl-11 pr-4 py-3 ' : 'px-4 py-3 ') + 'text-lg font-extrabold'
      : (currency ? 'pl-10 pr-3.5 py-2.5 ' : 'px-3.5 py-2.5 ') + 'text-sm font-semibold';

  return (
    <div className="relative">
      {currency && (
        <span
          className={
            'pointer-events-none select-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 ' +
            (size === 'lg' ? 'text-sm' : 'text-xs')
          }
        >
          Rp
        </span>
      )}
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        value={displayVal}
        onChange={handleChange}
        placeholder={placeholder}
        required={required}
        aria-label={ariaLabel}
        className={
          'w-full rounded-xl bg-obsidian-950 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-violet-400 transition ' +
          sizeClass +
          (className ? ' ' + className : '')
        }
      />
    </div>
  );
};
