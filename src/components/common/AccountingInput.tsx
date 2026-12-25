import { useRef, type ChangeEvent } from 'react';
import { X } from 'lucide-react';

interface AccountingInputProps {
  value: number;
  onChange: (amount: number) => void;
  placeholder?: string;
  size?: 'sm' | 'md' | 'lg';
  ariaLabel?: string;
  id?: string;
  className?: string;
}

/**
 * Input nominal berformat Akuntansi Indonesia (pemisah ribuan titik otomatis,
 * alignment rata kanan `tabular-nums`, prefix `Rp`, dan penjagaan posisi kursor).
 */
export function AccountingInput({
  value,
  onChange,
  placeholder = '0',
  size = 'md',
  ariaLabel = 'Nominal Rupiah',
  id,
  className = '',
}: AccountingInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const formatted = value > 0 ? Math.round(value).toLocaleString('id-ID') : '';

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const el = e.target;
    const raw = el.value;
    const selStart = el.selectionStart ?? raw.length;
    const digitsBeforeCursor = raw.slice(0, selStart).replace(/[^\d]/g, '').length;

    const cleanDigits = raw.replace(/[^\d]/g, '').slice(0, 14);
    const nextNum = cleanDigits ? Number(cleanDigits) : 0;
    onChange(nextNum);

    const nextFormatted = nextNum > 0 ? nextNum.toLocaleString('id-ID') : '';
    requestAnimationFrame(() => {
      const target = inputRef.current;
      if (!target) return;
      let seenDigits = 0;
      let nextPos = nextFormatted.length;
      for (let i = 0; i < nextFormatted.length; i += 1) {
        if (/\d/.test(nextFormatted[i])) {
          seenDigits += 1;
        }
        if (seenDigits >= digitsBeforeCursor) {
          nextPos = digitsBeforeCursor === 0 ? 0 : i + 1;
          break;
        }
      }
      target.setSelectionRange(nextPos, nextPos);
    });
  };

  const heightCls =
    size === 'lg' ? 'h-12 text-lg' : size === 'sm' ? 'h-9 text-xs' : 'h-11 text-sm';

  return (
    <div
      className={`flex items-center gap-2 rounded-2xl bg-slate-50 border border-slate-200 px-3 transition-all focus-within:bg-white focus-within:border-sky-500 focus-within:ring-4 focus-within:ring-sky-500/10 ${heightCls} ${className}`}
    >
      <span className="px-2 py-0.5 rounded-lg bg-slate-200/75 text-slate-700 text-[11px] font-extrabold font-mono shrink-0 select-none">
        Rp
      </span>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        value={formatted}
        onChange={handleChange}
        placeholder={placeholder}
        className="flex-1 min-w-0 bg-transparent text-right font-mono font-extrabold tabular-nums text-slate-900 placeholder:text-slate-300 focus:outline-none"
      />
      {value > 0 && (
        <button
          type="button"
          onClick={() => onChange(0)}
          aria-label="Hapus nominal"
          className="w-5 h-5 rounded-full bg-slate-200/80 hover:bg-slate-300 text-slate-600 flex items-center justify-center shrink-0 transition-colors"
        >
          <X size={11} />
        </button>
      )}
    </div>
  );
}
