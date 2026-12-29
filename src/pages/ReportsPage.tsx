import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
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
  const [chartMode, setChartMode] = useState<'area' | 'bar'>('area');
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

  const handleExportMonthCSV = () => {
    const monthTx = transactions.filter((t) => getMonthKey(t.occurred_at) === monthKey);
    const csv = buildTransactionsCSV(monthTx, wallets, categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan_keuangan_${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Laporan bulan ${formatMonthLabel(monthKey)} diunduh!`);
  };

  return (
    <div className="space-y-4">
      {/* Month Navigator + Actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="finora-card inline-flex items-center gap-1 rounded-full p-1">
          <button
            type="button"
            onClick={() => setMonthKey((k) => shiftMonthKey(k, -1))}
            className="w-8 h-8 rounded-full bg-slate-100/90 hover:bg-sky-50 hover:text-sky-700 flex items-center justify-center text-slate-700 transition-colors cursor-pointer"
            aria-label="Bulan Sebelumnya"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="px-2.5 text-xs font-extrabold text-slate-900 min-w-[118px] text-center">
            {formatMonthLabel(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => setMonthKey((k) => shiftMonthKey(k, 1))}
            className="w-8 h-8 rounded-full bg-slate-100/90 hover:bg-sky-50 hover:text-sky-700 flex items-center justify-center text-slate-700 transition-colors cursor-pointer"
            aria-label="Bulan Berikutnya"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="flex items-center gap-1.5 no-print">
          <button
            type="button"
            onClick={handleExportMonthCSV}
            className="h-9 px-3.5 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200/90 text-xs font-extrabold flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Download size={13} /> CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="finora-card w-9 h-9 rounded-full text-slate-700 hover:text-sky-700 flex items-center justify-center transition-colors cursor-pointer"
            title="Cetak PDF"
          >
            <Printer size={14} />
          </button>
        </div>
      </div>

      {/* Hero Total Spending + KPI Strip + Area/Bar Chart */}
      <section className="finora-card rounded-[28px] p-4 space-y-3.5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 w-32 h-32 rounded-full bg-sky-100/70 blur-2xl"
        />
        <div className="relative z-10 flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-sky-700/80">
              Total Pengeluaran Bulan Ini
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                {formatIDR(report.totalExpense, hideBalance)}
              </p>
              {report.expenseDeltaPct !== null && (
                <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200/70 text-[10px] font-extrabold font-mono text-rose-600">
                  {report.expenseDeltaPct >= 0
                    ? `+${report.expenseDeltaPct}%`
                    : `${report.expenseDeltaPct}%`}
                </span>
              )}
            </div>
          </div>

          <div className="flex rounded-full bg-slate-100 p-1 text-[11px] font-extrabold border border-slate-200/60">
            <button
              type="button"
              onClick={() => setChartMode('area')}
              className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                chartMode === 'area'
                  ? 'finora-cta-btn text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Kurva
            </button>
            <button
              type="button"
              onClick={() => setChartMode('bar')}
              className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                chartMode === 'bar'
                  ? 'finora-cta-btn text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Batang
            </button>
          </div>
        </div>

        {/* 3-Stat Executive Cashflow Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="finora-soft-box rounded-2xl px-2.5 py-2">
            <p className="text-[9.5px] font-bold text-slate-400">Pemasukan</p>
            <p className="text-xs font-extrabold font-mono tabular-nums text-emerald-600 mt-0.5 truncate">
              {formatCompactIDR(report.totalIncome, hideBalance)}
            </p>
          </div>
          <div className="finora-soft-box rounded-2xl px-2.5 py-2">
            <p className="text-[9.5px] font-bold text-slate-400">Net Cashflow</p>
            <p
              className={`text-xs font-extrabold font-mono tabular-nums mt-0.5 truncate ${
                report.totalIncome - report.totalExpense >= 0
                  ? 'text-sky-700'
                  : 'text-rose-600'
              }`}
            >
              {report.totalIncome - report.totalExpense >= 0 ? '+' : '-'}
              {formatCompactIDR(
                Math.abs(report.totalIncome - report.totalExpense),
                hideBalance
              )}
            </p>
          </div>
          <div className="finora-soft-box rounded-2xl px-2.5 py-2">
            <p className="text-[9.5px] font-bold text-slate-400">Savings Rate</p>
            <p className="text-xs font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
              {report.savingsRatePct}%
            </p>
          </div>
        </div>

        <div className="h-44 w-full pt-1">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'area' ? (
              <AreaChart data={sixMonthTrend}>
                <defs>
                  <linearGradient id="blueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={themePalette.primaryHex} stopOpacity={0.34} />
                    <stop offset="95%" stopColor={themePalette.primaryHex} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 10, fontWeight: 600 }}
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
                    borderRadius: '16px',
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
              <BarChart data={sixMonthTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 10, fontWeight: 600 }}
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
                    borderRadius: '16px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 14px 28px -10px rgba(15, 23, 42, 0.14)',
                    fontSize: '12px',
                    fontWeight: 700,
                  }}
                />
                <Bar dataKey="income" name="Pemasukan" fill={themePalette.lightHex} radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" name="Pengeluaran" fill={themePalette.primaryHex} radius={[6, 6, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* Monthly Budget Summary Card (Batik motif + 3-stat strip) */}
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
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-semibold text-white/85">Monthly Budget</p>
              {effectiveBudgetLimit > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border ${
                    effectiveBudgetSpent > effectiveBudgetLimit
                      ? 'bg-rose-500/80 border-rose-200/50 text-white'
                      : effectiveBudgetPct >= 80
                        ? 'bg-amber-400/90 border-amber-200/50 text-slate-900'
                        : 'bg-white/20 border-white/30 text-white'
                  }`}
                >
                  {effectiveBudgetSpent > effectiveBudgetLimit
                    ? 'Over Budget'
                    : effectiveBudgetPct >= 80
                      ? 'Hampir Limit'
                      : 'Terkontrol'}
                </span>
              )}
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums leading-none">
              {effectiveBudgetLimit > 0
                ? formatIDR(effectiveBudgetLimit, hideBalance)
                : 'Belum Diatur'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            className="h-8 px-3.5 rounded-full bg-white text-sky-700 font-extrabold text-xs inline-flex items-center gap-1 shadow-sm hover:scale-105 transition-transform shrink-0"
          >
            <Pencil size={12} /> {effectiveBudgetLimit > 0 ? 'Edit' : 'Atur'}
          </button>
        </div>

        {effectiveBudgetLimit > 0 ? (
          <div className="relative z-10 space-y-2.5">
            <div className="w-full h-2.5 rounded-full bg-white/25 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{ width: `${Math.min(100, effectiveBudgetPct)}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/15 px-2.5 py-1.5">
                <p className="text-[9.5px] text-white/75">Terpakai</p>
                <p className="font-mono tabular-nums font-extrabold truncate">
                  {formatCompactIDR(effectiveBudgetSpent, hideBalance)}
                </p>
              </div>
              <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/15 px-2.5 py-1.5">
                <p className="text-[9.5px] text-white/75">Persentase</p>
                <p className="font-mono tabular-nums font-extrabold">{effectiveBudgetPct}%</p>
              </div>
              <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/15 px-2.5 py-1.5">
                <p className="text-[9.5px] text-white/75">
                  {effectiveBudgetSpent > effectiveBudgetLimit ? 'Lebih' : 'Tersisa'}
                </p>
                <p className="font-mono tabular-nums font-extrabold truncate">
                  {formatCompactIDR(
                    Math.abs(effectiveBudgetLimit - effectiveBudgetSpent),
                    hideBalance
                  )}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <p className="relative z-10 text-[11px] text-white/85">
            Klik <strong>Atur</strong> untuk menetapkan batas pengeluaran bulanan Anda.
          </p>
        )}
      </section>

      {/* Donut Spending Breakdown + Top Categories */}
      <section className="finora-card rounded-[26px] p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            Top Categories &amp; Breakdown
          </h3>
          <button
            type="button"
            onClick={() => {
              setEditingCategory(null);
              setCatModalOpen(true);
            }}
            className="px-3 py-1 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200/80 text-xs font-extrabold text-sky-700 transition-colors cursor-pointer"
          >
            + Kategori
          </button>
        </div>

        {report.expenseByCategory.length === 0 ? (
          <div className="py-4 flex flex-col items-center text-center space-y-2">
            <img
              src="/assets/analytics-art.svg"
              alt="Ilustrasi Analitik"
              className="w-40 h-28 object-contain"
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
                    cornerRadius={5}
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
                <span className="text-xs font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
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
                      className="w-10 h-10 rounded-full border border-black/5 ring-2 ring-white shadow-sm flex items-center justify-center shrink-0"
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
                          <span className="font-mono tabular-nums font-extrabold text-slate-900">
                            {formatIDR(item.amount, hideBalance)}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-[10px] font-extrabold tabular-nums text-slate-600 min-w-[36px] text-center">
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

      {/* Smart Money Tip Card */}
      <section className="finora-card rounded-[24px] bg-gradient-to-br from-sky-50/90 via-white to-sky-50/50 border-sky-200/80 p-4 flex items-center gap-3.5">
        <img
          src="/assets/money-tip.svg"
          alt="Money Tip"
          className="w-14 h-14 object-contain shrink-0 drop-shadow-sm"
        />
        <div className="min-w-0 space-y-1">
          <span className="inline-block px-2 py-0.5 rounded-full bg-sky-100/80 text-[9.5px] font-extrabold uppercase tracking-wider text-sky-700">
            Smart Money Tip
          </span>
          <p className="text-[11.5px] text-slate-600 leading-relaxed font-medium">
            {effectiveBudgetLimit > 0
              ? effectiveBudgetPct <= 70
                ? `Mantap! Pemakaian budget bulan ini masih ${effectiveBudgetPct}%, pertahankan di bawah 70%.`
                : effectiveBudgetPct <= 100
                  ? `Budget sudah terpakai ${effectiveBudgetPct}%. Rem pengeluaran non-prioritas akhir bulan ya!`
                  : `Budget terlewati (${effectiveBudgetPct}%). Cek kategori terbesar di atas atau sesuaikan limit budget.`
              : 'Atur Monthly Budget bulanan agar cashflow tetap terkontrol dan target tabungan cepat tercapai!'}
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
