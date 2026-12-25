import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, PiggyBank, X } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { AccountingInput } from '@/components/common/AccountingInput';
import { formatIDR } from '@/lib/format';

interface MonthlyBudgetModalProps {
  open: boolean;
  currentSpent: number;
  categoryBudgetSum: number;
  onClose: () => void;
}

const PRESET_BUDGETS = [2_000_000, 3_500_000, 5_000_000, 7_500_000, 10_000_000];

export function MonthlyBudgetModal({
  open,
  currentSpent,
  categoryBudgetSum,
  onClose,
}: MonthlyBudgetModalProps) {
  const { monthlyBudgetLimit, setMonthlyBudgetLimit } = useFinanceAuth();
  const [budgetAmount, setBudgetAmount] = useState<number>(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const initial = monthlyBudgetLimit > 0 ? monthlyBudgetLimit : categoryBudgetSum;
    setBudgetAmount(initial > 0 ? initial : 0);
  }, [open, monthlyBudgetLimit, categoryBudgetSum]);

  if (!open) return null;

  const previewPct =
    budgetAmount > 0 ? Math.min(100, Math.round((currentSpent / budgetAmount) * 100)) : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setMonthlyBudgetLimit(budgetAmount);
      toast.success(
        budgetAmount > 0
          ? `Monthly Budget diatur ke ${formatIDR(budgetAmount)}!`
          : 'Monthly Budget mengikuti total budget kategori.'
      );
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menyimpan Monthly Budget.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl p-5 pb-safe space-y-4 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
              <PiggyBank size={18} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Atur Monthly Budget
              </h2>
              <p className="text-[11px] text-slate-500">
                Tentukan batas pengeluaran maksimal bulanan Anda
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-600">
                Nominal Budget Bulanan (Rp)
              </label>
              {categoryBudgetSum > 0 && (
                <button
                  type="button"
                  onClick={() => setBudgetAmount(categoryBudgetSum)}
                  className="text-[11px] font-bold text-sky-600 hover:underline"
                >
                  Pakai total kategori ({formatIDR(categoryBudgetSum)})
                </button>
              )}
            </div>
            <AccountingInput
              size="lg"
              value={budgetAmount}
              onChange={setBudgetAmount}
              placeholder="5.000.000"
              ariaLabel="Nominal Budget Bulanan"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {PRESET_BUDGETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setBudgetAmount(amt)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                    budgetAmount === amt
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  Rp {(amt / 1_000_000).toLocaleString('id-ID')} jt
                </button>
              ))}
            </div>
          </div>

          {budgetAmount > 0 && (
            <div className="finora-soft-box rounded-2xl p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Terpakai bulan ini:</span>
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatIDR(currentSpent)} ({previewPct}%)
                </strong>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-600 transition-all"
                  style={{ width: `${previewPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500">Sisa budget:</span>
                <strong
                  className={`font-mono tabular-nums ${
                    currentSpent > budgetAmount ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {currentSpent > budgetAmount
                    ? `Over ${formatIDR(currentSpent - budgetAmount)}`
                    : formatIDR(budgetAmount - currentSpent)}
                </strong>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            {monthlyBudgetLimit > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setBudgetAmount(0);
                  void setMonthlyBudgetLimit(0).then(() => {
                    toast.success('Reset ke total budget kategori.');
                    onClose();
                  });
                }}
                className="h-11 px-4 rounded-2xl bg-slate-100 text-slate-600 text-xs font-bold"
              >
                Reset
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-md shadow-sky-600/20"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              <span>Simpan Monthly Budget</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
