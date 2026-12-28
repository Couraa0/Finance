import { useState, type FormEvent } from 'react';
import { Plus, RotateCcw, X, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { AccountingInput } from '@/components/common/AccountingInput';
import {
  DEFAULT_QUICK_AMOUNTS,
  MAX_QUICK_AMOUNTS,
  formatQuickAmountLabel,
  normalizeQuickAmounts,
  readQuickAmounts,
  saveQuickAmounts,
} from '@/lib/quick-amounts';
import { formatIDR } from '@/lib/format';

const SUGGESTED_PRESETS = [5_000, 15_000, 20_000, 50_000, 150_000, 500_000, 1_000_000];

export function SettingsShortcutsPage() {
  const { user } = useFinanceAuth();
  const [amounts, setAmounts] = useState<number[]>(() => readQuickAmounts(user?.id));
  const [newAmount, setNewAmount] = useState<number>(0);

  const persist = (next: number[], message?: string) => {
    const saved = saveQuickAmounts(user?.id, next);
    setAmounts(saved);
    if (message) toast.success(message);
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (newAmount <= 0) {
      toast.error('Masukkan nominal shortcut lebih dari 0.');
      return;
    }
    if (amounts.includes(newAmount)) {
      toast.info(`Nominal ${formatIDR(newAmount)} sudah ada.`);
      return;
    }
    if (amounts.length >= MAX_QUICK_AMOUNTS) {
      toast.error(`Maksimal ${MAX_QUICK_AMOUNTS} shortcut nominal.`);
      return;
    }
    persist(normalizeQuickAmounts([...amounts, newAmount]), `${formatQuickAmountLabel(newAmount)} ditambahkan!`);
    setNewAmount(0);
  };

  const handleTogglePreset = (val: number) => {
    if (amounts.includes(val)) {
      if (amounts.length <= 1) {
        toast.error('Minimal sisakan 1 shortcut nominal.');
        return;
      }
      persist(amounts.filter((a) => a !== val));
    } else {
      if (amounts.length >= MAX_QUICK_AMOUNTS) {
        toast.error(`Maksimal ${MAX_QUICK_AMOUNTS} shortcut nominal.`);
        return;
      }
      persist(normalizeQuickAmounts([...amounts, val]));
    }
  };

  const handleRemove = (val: number) => {
    if (amounts.length <= 1) {
      toast.error('Minimal sisakan 1 shortcut nominal.');
      return;
    }
    persist(amounts.filter((a) => a !== val), `${formatQuickAmountLabel(val)} dihapus.`);
  };

  const handleReset = () => {
    persist([...DEFAULT_QUICK_AMOUNTS], 'Shortcut dikembalikan ke default.');
  };

  return (
    <div className="space-y-4">
      {/* Live Preview Banner */}
      <section className="finora-blue-card rounded-[24px] p-5 text-white space-y-3 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 mix-blend-overlay"
          style={{
            backgroundImage: "url('/assets/batik-card-pattern.svg')",
            backgroundSize: '140px 140px',
          }}
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
              <Zap size={16} />
            </span>
            <div>
              <p className="text-sm font-extrabold">Preview Tombol Cepat</p>
              <p className="text-[11px] text-white/80">
                Tampil saat mencatat transaksi ({amounts.length}/{MAX_QUICK_AMOUNTS})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="h-8 px-3 rounded-full bg-white text-sky-700 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 shadow-sm"
          >
            <RotateCcw size={12} /> Default
          </button>
        </div>

        <div className="relative z-10 flex flex-wrap gap-1.5">
          {amounts.map((q) => (
            <span
              key={q}
              className="px-3 py-1 rounded-xl bg-white/20 backdrop-blur-sm border border-white/25 text-xs font-extrabold font-mono tabular-nums"
            >
              {formatQuickAmountLabel(q)}
            </span>
          ))}
        </div>
      </section>

      {/* Active Shortcuts List (Removable) */}
      <section className="finora-card rounded-[24px] p-4 space-y-3">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Shortcut Aktif</h2>
          <p className="text-[11px] text-slate-500">
            Ketuk tombol × untuk menghapus nominal yang tidak dibutuhkan.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {amounts.map((q) => (
            <div
              key={q}
              className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold"
            >
              <span className="font-mono tabular-nums">{formatIDR(q)}</span>
              <button
                type="button"
                onClick={() => handleRemove(q)}
                aria-label={`Hapus ${formatIDR(q)}`}
                className="w-5 h-5 rounded-full bg-white hover:bg-rose-50 hover:text-rose-600 text-slate-400 flex items-center justify-center transition-colors"
              >
                <X size={11} />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Add Custom Nominal */}
      <section className="finora-card rounded-[24px] p-4 space-y-3">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Tambah Nominal Kustom</h2>
          <p className="text-[11px] text-slate-500">
            Masukkan angka bebas sesuai nominal transaksi yang paling sering dipakai.
          </p>
        </div>

        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <AccountingInput
              size="md"
              value={newAmount}
              onChange={setNewAmount}
              placeholder="Contoh: 20.000"
              ariaLabel="Nominal Shortcut Baru"
            />
          </div>
          <button
            type="submit"
            disabled={amounts.length >= MAX_QUICK_AMOUNTS}
            className="finora-cta-btn h-11 px-4 rounded-2xl disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus size={15} /> Tambah
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 space-y-2">
          <p className="text-[11px] font-bold text-slate-500">Rekomendasi Cepat:</p>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_PRESETS.map((val) => {
              const active = amounts.includes(val);
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleTogglePreset(val)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition-all font-mono tabular-nums cursor-pointer ${
                    active
                      ? 'finora-cta-btn text-white border-transparent'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-sky-300'
                  }`}
                >
                  {formatQuickAmountLabel(val)}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
