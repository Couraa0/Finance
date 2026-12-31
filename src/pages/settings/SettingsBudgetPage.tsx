import { useMemo, useState } from 'react';
import { Pencil, PiggyBank, Plus, Tag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { deleteCategory } from '@/lib/finance-db';
import { formatIDR, getMonthKey } from '@/lib/format';
import { buildMonthlyReport } from '@/lib/reports';
import { getCategoryIcon } from '@/lib/category-icons';
import { SwipeableRow } from '@/components/common/SwipeableRow';
import { CategoryFormModal } from '@/components/categories/CategoryFormModal';
import { MonthlyBudgetModal } from '@/components/reports/MonthlyBudgetModal';
import type { CategoryType, FinanceCategory } from '@/types/finance';

export function SettingsBudgetPage() {
  const { monthlyBudgetLimit } = useFinanceAuth();
  const confirm = useConfirm();
  const { categories, transactions, invalidateAll } = useFinanceData();

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<FinanceCategory | null>(null);
  const [catTab, setCatTab] = useState<CategoryType>('expense');
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);

  const currentMonthReport = useMemo(
    () => buildMonthlyReport(transactions, categories, getMonthKey()),
    [transactions, categories]
  );

  const categoryBudgetSum = useMemo(
    () =>
      categories
        .filter((c) => c.type === 'expense')
        .reduce((s, c) => s + (Number(c.monthly_budget) || 0), 0),
    [categories]
  );

  const effectiveBudget =
    monthlyBudgetLimit > 0 ? monthlyBudgetLimit : categoryBudgetSum;
  const budgetPct =
    effectiveBudget > 0
      ? Math.min(100, Math.round((currentMonthReport.totalExpense / effectiveBudget) * 100))
      : 0;

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === catTab),
    [categories, catTab]
  );

  const handleDeleteCategory = async (c: FinanceCategory) => {
    const ok = await confirm({
      title: 'Hapus Kategori?',
      description: 'Kategori ini akan dihapus dari daftar pilihan transaksi Anda.',
      highlight: c.name,
      confirmText: 'Ya, Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteCategory(c.id);
      toast.success(`Kategori "${c.name}" dihapus.`);
      void invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menghapus kategori.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Monthly Budget Hero Card */}
      <section className="finora-blue-card rounded-[24px] p-5 text-white space-y-3.5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-65 mix-blend-overlay"
          style={{
            backgroundImage: "url('/assets/batik-card-pattern.svg')",
            backgroundSize: '140px 140px',
            backgroundRepeat: 'repeat',
          }}
        />
        <img
          src="/assets/batik-mega-mendung.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-2 right-0 w-44 h-auto opacity-80"
        />

        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold text-white/85 inline-flex items-center gap-1.5">
              <PiggyBank size={13} /> Monthly Budget Utama
            </p>
            <p className="text-2xl font-extrabold font-mono tabular-nums leading-none">
              {effectiveBudget > 0 ? formatIDR(effectiveBudget) : 'Belum Diatur'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            className="h-9 px-3.5 rounded-full bg-white text-sky-700 text-xs font-extrabold flex items-center gap-1 shadow-sm shrink-0"
          >
            <Pencil size={12} /> {effectiveBudget > 0 ? 'Edit' : 'Atur'}
          </button>
        </div>

        {effectiveBudget > 0 ? (
          <div className="relative z-10 space-y-2">
            <div className="w-full h-2.5 rounded-full bg-white/25 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{ width: `${Math.min(100, budgetPct)}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-white/90 font-mono tabular-nums">
              <span>Terpakai {formatIDR(currentMonthReport.totalExpense)} ({budgetPct}%)</span>
              <span>
                {monthlyBudgetLimit > 0 ? 'Limit Kustom' : 'Total Kategori'}
              </span>
            </div>
          </div>
        ) : (
          <p className="relative z-10 text-[11px] text-white/85">
            Atur nominal batas pengeluaran bulanan atau isi limit per kategori di bawah.
          </p>
        )}
      </section>

      {/* Categories CRUD */}
      <section className="finora-card rounded-[26px] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200/70 text-sky-600 flex items-center justify-center">
              <Tag size={15} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Daftar Kategori
              </h2>
              <p className="text-[11px] text-slate-500">Geser kiri/kanan untuk edit atau hapus</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingCategory(null);
              setCatModalOpen(true);
            }}
            className="finora-cta-btn h-8 px-3.5 rounded-full text-white text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus size={13} /> Tambah
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/60">
          <button
            type="button"
            onClick={() => setCatTab('expense')}
            className={`h-8 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              catTab === 'expense'
                ? 'finora-cta-btn text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pengeluaran ({categories.filter((c) => c.type === 'expense').length})
          </button>
          <button
            type="button"
            onClick={() => setCatTab('income')}
            className={`h-8 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              catTab === 'income'
                ? 'finora-cta-btn text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pemasukan ({categories.filter((c) => c.type === 'income').length})
          </button>
        </div>

        <div className="space-y-2">
          {filteredCategories.map((c) => {
            const CatIcon = getCategoryIcon(c.icon);
            return (
              <SwipeableRow
                key={c.id}
                roundedClassName="rounded-2xl"
                leftActions={[
                  {
                    label: 'Edit',
                    icon: <Pencil size={13} />,
                    tone: 'primary',
                    onTrigger: () => {
                      setEditingCategory(c);
                      setCatModalOpen(true);
                    },
                  },
                ]}
                rightActions={[
                  {
                    label: 'Hapus',
                    icon: <Trash2 size={13} />,
                    tone: 'danger',
                    onTrigger: () => void handleDeleteCategory(c),
                  },
                ]}
              >
                <div className="py-2.5 px-3 bg-white hover:bg-slate-50 rounded-2xl border border-slate-200/90 hover:border-sky-300 flex items-center justify-between gap-2 text-xs transition-colors">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-full border border-black/5 ring-2 ring-white shadow-sm flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${c.color || '#0284c7'}18`,
                        color: c.color || '#0284c7',
                      }}
                    >
                      <CatIcon size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-extrabold text-slate-800 truncate">{c.name}</p>
                      <p className="text-[10.5px] text-slate-400 font-mono tabular-nums">
                        {c.type === 'income'
                          ? 'Pemasukan'
                          : c.monthly_budget > 0
                            ? `Budget: ${formatIDR(c.monthly_budget)}/bln`
                            : 'Tanpa limit budget'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(c);
                      setCatModalOpen(true);
                    }}
                    className="h-8 px-2.5 rounded-xl bg-slate-100 hover:bg-sky-50 hover:text-sky-600 border border-slate-200/80 text-slate-600 font-extrabold text-[11px] flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                  >
                    <Pencil size={12} /> Edit
                  </button>
                </div>
              </SwipeableRow>
            );
          })}
        </div>
      </section>

      <CategoryFormModal
        open={catModalOpen}
        category={editingCategory}
        onClose={() => setCatModalOpen(false)}
        onSaved={invalidateAll}
      />

      <MonthlyBudgetModal
        open={budgetModalOpen}
        currentSpent={currentMonthReport.totalExpense}
        categoryBudgetSum={categoryBudgetSum}
        onClose={() => setBudgetModalOpen(false)}
      />
    </div>
  );
}
