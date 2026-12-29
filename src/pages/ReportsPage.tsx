import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  PiggyBank,
  Printer,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import {
  formatCompactIDR,
  formatIDR,
  formatMonthLabel,
  getMonthKey,
  shiftMonthKey,
} from '@/lib/format';
import {
  buildBudgetProgress,
  buildMonthlyReport,
  buildMultiMonthTrend,
  buildTransactionsCSV,
} from '@/lib/reports';
import { getCategoryIcon } from '@/lib/category-icons';
import { getAppTheme } from '@/lib/themes';
import type { FinanceCategory } from '@/types/finance';
import { CategoryFormModal } from '@/components/categories/CategoryFormModal';
import { MonthlyBudgetModal } from '@/components/reports/MonthlyBudgetModal';

export function ReportsPage() {
  const { hideBalance, theme, monthlyBudgetLimit } = useFinanceAuth();
  const themePalette = getAppTheme(theme);
  const { transactions, categories, wallets, invalidateAll } = useFinanceData();
  const [monthKey, setMonthKey] = useState(() => getMonthKey());
  const [chartMode, setChartMode] = useState<'area' | 'bar'>('bar');
  const [editingCategory, setEditingCategory] = useState<FinanceCategory | null>(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);

  const report = useMemo(
    () => buildMonthlyReport(transactions, categories, monthKey),
    [transactions, categories, monthKey]
  );

  const sixMonthTrend = useMemo(
    () => buildMultiMonthTrend(transactions, monthKey, 6),
    [transactions, monthKey]
  );

  const budgetProgress = useMemo(
    () => buildBudgetProgress(transactions, categories, monthKey),
    [transactions, categories, monthKey]
  );

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const categoryBudgetSum = useMemo(
    () =>
      categories
        .filter((c) => c.type === 'expense')
        .reduce((s, c) => s + (Number(c.monthly_budget) || 0), 0),
    [categories]
  );

  const effectiveBudgetLimit =
    monthlyBudgetLimit > 0 ? monthlyBudgetLimit : categoryBudgetSum;
  const effectiveBudgetSpent =
    monthlyBudgetLimit > 0
      ? report.totalExpense
      : budgetProgress.reduce((s, b) => s + b.spent, 0);
  const effectiveBudgetPct =
    effectiveBudgetLimit > 0
      ? Math.min(100, Math.round((effectiveBudgetSpent / effectiveBudgetLimit) * 100))
      : 0;
  const budgetSegments =
    effectiveBudgetLimit > 0
      ? Math.min(
          8,
          Math.max(effectiveBudgetSpent > 0 ? 1 : 0, Math.round((effectiveBudgetPct / 100) * 8))
        )
      : 0;

  const ringRadius = 25;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const clampedSavingsRate = Math.max(0, Math.min(100, report.savingsRatePct));
  const ringOffset = ringCircumference - (clampedSavingsRate / 100) * ringCircumference;

  const handleExportMonthCSV = () => {
    const monthTx = transactions.filter((t) => getMonthKey(t.occurred_at) === monthKey);
    const csv = buildTransactionsCSV(monthTx, wallets, categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rf_v1_laporan_${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Laporan bulan ${formatMonthLabel(monthKey)} diunduh!`);
  };

  return (
    <div className="space-y-4">
      {/* Month Navigator + Frosted Glass Actions over Top Sky */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-full p-1 bg-white/20 backdrop-blur-md border border-white/35 text-white">
          <button
            type="button"
            onClick={() => setMonthKey((k) => shiftMonthKey(k, -1))}
            className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/35 flex items-center justify-center text-white transition-colors cursor-pointer"
            aria-label="Bulan Sebelumnya"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="px-2.5 text-xs font-extrabold min-w-[116px] text-center">
            {formatMonthLabel(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => setMonthKey((k) => shiftMonthKey(k, 1))}
            className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/35 flex items-center justify-center text-white transition-colors cursor-pointer"
            aria-label="Bulan Berikutnya"
          >
            <ChevronRight size={15} />
          </button>
        </div>

        <div className="flex items-center gap-1.5 no-print">
          <button
            type="button"
            onClick={handleExportMonthCSV}
            className="h-8 px-3 rounded-full bg-white/20 hover:bg-white/35 backdrop-blur-md border border-white/35 text-white text-xs font-extrabold flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Download size={13} /> CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/35 backdrop-blur-md border border-white/35 text-white flex items-center justify-center transition-colors cursor-pointer"
            title="Cetak PDF"
          >
            <Printer size={13} />
          </button>
        </div>
      </div>

      {/* 1. Large Elevated White Tracker Showcase Card (matches Image 1 Right "My Habits Tracker") */}
      <section className="finora-card rounded-[32px] p-5 space-y-4">
        {/* Centered Mascot + Key Stat Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-20 h-20 rounded-[26px] overflow-hidden border-2 border-sky-100 shadow-md">
            <img
              src="/assets/avatars/momo.jpg"
              alt="Financial Tracker Mascot"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400">
              Pengeluaran {formatMonthLabel(monthKey)}
            </p>
            <div className="flex items-center justify-center gap-2 mt-0.5">
              <h2 className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                {formatIDR(report.totalExpense, hideBalance)}
              </h2>
              {report.expenseDeltaPct !== null && (
                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-[10px] font-extrabold font-mono text-rose-600">
                  {report.expenseDeltaPct >= 0
                    ? `+${report.expenseDeltaPct}%`
                    : `${report.expenseDeltaPct}%`}
                </span>
              )}
            </div>
            <p className="text-[11.5px] font-medium text-slate-400 mt-0.5">
              {report.txCount} transaksi tercatat bulan ini
            </p>
          </div>

          <div className="inline-flex rounded-full bg-slate-100 p-1 text-[11px] font-extrabold">
            <button
              type="button"
              onClick={() => setChartMode('bar')}
              className={`px-3.5 py-1 rounded-full transition-all cursor-pointer ${
                chartMode === 'bar'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Batang
            </button>
            <button
              type="button"
              onClick={() => setChartMode('area')}
              className={`px-3.5 py-1 rounded-full transition-all cursor-pointer ${
                chartMode === 'area'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Kurva
            </button>
          </div>
        </div>

        <div className="h-44 w-full pt-1">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'area' ? (
              <AreaChart data={sixMonthTrend}>
                <defs>
                  <linearGradient id="blueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={themePalette.primaryHex} stopOpacity={0.32} />
                    <stop offset="95%" stopColor={themePalette.primaryHex} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f8" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 700, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 10, fontWeight: 600, fill: '#94a3b8' }}
                  width={42}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    v >= 1_000_000 ? `${(v / 1_000_000).toFixed(0)}jt` : `${Math.round(v / 1000)}k`
                  }
                />
                <Tooltip
                  formatter={(val: number) => formatIDR(val, hideBalance)}
                  contentStyle={{
                    borderRadius: '18px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 14px 28px -10px rgba(15, 23, 42, 0.14)',
                    fontSize: '12px',
                    fontWeight: 700,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Pengeluaran"
                  stroke={themePalette.primaryHex}
                  strokeWidth={2.6}
                  fill="url(#blueAreaGrad)"
                />
              </AreaChart>
            ) : (
              <BarChart data={sixMonthTrend} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f8" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 700, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 10, fontWeight: 600, fill: '#94a3b8' }}
                  width={42}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    v >= 1_000_000 ? `${(v / 1_000_000).toFixed(0)}jt` : `${Math.round(v / 1000)}k`
                  }
                />
                <Tooltip
                  formatter={(val: number) => formatIDR(val, hideBalance)}
                  contentStyle={{
                    borderRadius: '18px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 14px 28px -10px rgba(15, 23, 42, 0.14)',
                    fontSize: '12px',
                    fontWeight: 700,
                  }}
                />
                <Bar dataKey="income" name="Pemasukan" fill={themePalette.lightHex} radius={[8, 8, 8, 8]} />
                <Bar dataKey="expense" name="Pengeluaran" fill={themePalette.primaryHex} radius={[8, 8, 8, 8]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* 2. Two-Column Bento Cards (matches "Sleep time" + "Workout time" Ring in Image 1 Right) */}
      <section className="grid grid-cols-2 gap-3">
        <div className="finora-card rounded-[26px] p-4 space-y-2.5">
          <p className="text-xs font-extrabold text-slate-800">Net Cashflow</p>
          <p
            className={`text-lg font-bold font-mono tabular-nums truncate ${
              report.totalIncome - report.totalExpense >= 0
                ? 'text-emerald-600'
                : 'text-rose-600'
            }`}
          >
            {report.totalIncome - report.totalExpense >= 0 ? '+' : '-'}
            {formatCompactIDR(
              Math.abs(report.totalIncome - report.totalExpense),
              hideBalance
            )}
          </p>
          <div className="space-y-1 text-[10.5px] font-semibold text-slate-400">
            <div className="flex justify-between">
              <span>Masuk</span>
              <span className="font-mono font-bold text-emerald-600">
                {formatCompactIDR(report.totalIncome, hideBalance)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Keluar</span>
              <span className="font-mono font-bold text-orange-500">
                {formatCompactIDR(report.totalExpense, hideBalance)}
              </span>
            </div>
          </div>
        </div>

        <div className="finora-card rounded-[26px] p-4 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between">
            <div className="relative w-14 h-14 flex items-center justify-center">
              <svg className="w-14 h-14 -rotate-90" viewBox="0 0 60 60">
                <circle
                  cx="30"
                  cy="30"
                  r={ringRadius}
                  fill="none"
                  stroke="#eef2f8"
                  strokeWidth="6"
                />
                <circle
                  cx="30"
                  cy="30"
                  r={ringRadius}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <span className="absolute text-[11px] font-extrabold font-mono text-slate-800">
                {report.savingsRatePct}%
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[9.5px] font-extrabold text-emerald-600">
              {report.savingsRatePct >= 20 ? 'Sehat' : 'Pantau'}
            </span>
          </div>
          <div>
            <p className="text-xs font-extrabold text-slate-900">Savings Rate</p>
            <p className="text-[10.5px] font-medium text-slate-400">
              Porsi sisa pemasukan
            </p>
          </div>
        </div>
      </section>

      {/* 3. Segmented Capsule Monthly Budget Row (matches "Drink Water ●●●○○○○○ 3/8" in Image 1 Right) */}
      <section
        onClick={() => setBudgetModalOpen(true)}
        className="finora-card rounded-[26px] p-4 flex items-center gap-3.5 cursor-pointer hover:border-sky-300 transition-all"
      >
        <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
          <PiggyBank size={20} />
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-900 truncate">
              Monthly Budget
            </span>
            <span className="text-[10.5px] font-bold text-slate-400 shrink-0">
              {effectiveBudgetLimit > 0
                ? formatCompactIDR(effectiveBudgetLimit, hideBalance)
                : 'Klik Atur'}
            </span>
          </div>

          <div className="grid grid-cols-8 gap-1" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <span
                key={i}
                className={`h-2 rounded-full ${
                  i < budgetSegments
                    ? effectiveBudgetSpent > effectiveBudgetLimit
                      ? 'bg-rose-500'
                      : 'bg-sky-500'
                    : 'bg-slate-100'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-xs font-extrabold font-mono shrink-0 flex items-center gap-1">
          <span>{effectiveBudgetLimit > 0 ? `${effectiveBudgetPct}%` : 'Atur'}</span>
          <Pencil size={10} />
        </div>
      </section>

      {/* 4. Donut Spending Breakdown + Top Categories */}
      <section className="finora-card rounded-[28px] p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Top Categories &amp; Breakdown
          </h3>
          <button
            type="button"
            onClick={() => {
              setEditingCategory(null);
              setCatModalOpen(true);
            }}
            className="px-3 py-1 rounded-full bg-sky-50 hover:bg-sky-100 text-xs font-extrabold text-sky-700 transition-colors cursor-pointer"
          >
            + Kategori
          </button>
        </div>

        {report.expenseByCategory.length === 0 ? (
          <div className="py-5 flex flex-col items-center text-center space-y-2.5">
            <img
              src="/assets/avatars/cielo.jpg"
              alt="Belum Ada Pengeluaran"
              className="w-16 h-16 rounded-2xl object-cover shadow-sm"
            />
            <p className="text-xs text-slate-500">
              Belum ada pengeluaran tercatat di bulan ini.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={report.expenseByCategory}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={54}
                    outerRadius={78}
                    paddingAngle={3}
                    cornerRadius={6}
                  >
                    {report.expenseByCategory.map((item) => (
                      <Cell key={item.categoryId} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number) => formatIDR(val, hideBalance)}
                    contentStyle={{
                      borderRadius: '16px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 14px 28px -10px rgba(15, 23, 42, 0.14)',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Total
                </span>
                <span className="text-xs font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {formatCompactIDR(report.totalExpense, hideBalance)}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {report.expenseByCategory.map((item) => {
                const fullCat = catMap.get(item.categoryId);
                const CatIcon = getCategoryIcon(fullCat?.icon);
                return (
                  <div key={item.categoryId} className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${item.color}18`, color: item.color }}
                    >
                      <CatIcon size={16} />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold text-slate-800 truncate">
                          {item.name}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums font-bold text-slate-900">
                            {formatIDR(item.amount, hideBalance)}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-lg bg-slate-100 text-[10px] font-extrabold tabular-nums text-slate-600 min-w-[36px] text-center">
                            {item.pct}%
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                    {fullCat && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategory(fullCat);
                          setCatModalOpen(true);
                        }}
                        className="p-1.5 rounded-xl text-slate-400 hover:bg-sky-50 hover:text-sky-600 transition-colors cursor-pointer"
                        title={`Edit kategori ${fullCat.name}`}
                      >
                        <Pencil size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 5. Mascot Smart Money Tip Card */}
      <section className="finora-card rounded-[26px] p-4 flex items-center gap-3.5">
        <img
          src="/assets/avatars/kero.jpg"
          alt="Kero Tip"
          className="w-14 h-14 rounded-2xl object-cover shrink-0 shadow-sm"
        />
        <div className="min-w-0 space-y-1">
          <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-700">
            Kero&apos;s Money Tip
          </span>
          <p className="text-[11.5px] text-slate-600 leading-relaxed font-medium">
            {effectiveBudgetLimit > 0
              ? effectiveBudgetPct <= 70
                ? `Mantap! Pemakaian budget bulan ini masih ${effectiveBudgetPct}%, pertahankan ritme hematmu.`
                : effectiveBudgetPct <= 100
                  ? `Budget sudah terpakai ${effectiveBudgetPct}%. Rem pengeluaran non-prioritas akhir bulan ya!`
                  : `Budget terlewati (${effectiveBudgetPct}%). Cek kategori terbesar di atas atau sesuaikan limit budget.`
              : 'Atur Monthly Budget bulanan agar arus kas tetap tenang dan target tabungan cepat tercapai!'}
          </p>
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
        currentSpent={report.totalExpense}
        categoryBudgetSum={categoryBudgetSum}
        onClose={() => setBudgetModalOpen(false)}
      />
    </div>
  );
}
