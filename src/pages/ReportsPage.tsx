import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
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

export function ReportsPage() {
  const { hideBalance } = useFinanceAuth();
  const { transactions, categories, wallets } = useFinanceData();
  const [monthKey, setMonthKey] = useState(() => getMonthKey());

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
      {/* Month Navigator + Export Actions */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-3 flex items-center justify-between gap-2 shadow-sm">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMonthKey((k) => shiftMonthKey(k, -1))}
            className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-slate-800 hover:bg-sky-100 flex items-center justify-center text-sky-700 dark:text-sky-300"
            aria-label="Bulan Sebelumnya"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="px-2 text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white min-w-[130px] text-center">
            {formatMonthLabel(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => setMonthKey((k) => shiftMonthKey(k, 1))}
            className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-slate-800 hover:bg-sky-100 flex items-center justify-center text-sky-700 dark:text-sky-300"
            aria-label="Bulan Berikutnya"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="flex items-center gap-1.5 no-print">
          <button
            type="button"
            onClick={handleExportMonthCSV}
            className="h-9 px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-xs font-bold flex items-center gap-1"
            title="Download CSV Bulanan"
          >
            <Download size={14} /> CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-2.5 rounded-xl bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1"
            title="Cetak / Print PDF"
          >
            <Printer size={14} />
          </button>
        </div>
      </div>

      {/* 4 Monthly KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Pemasukan</span>
            <TrendingUp size={14} className="text-emerald-500" />
          </div>
          <p className="text-base font-extrabold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            {formatCompactIDR(report.totalIncome, hideBalance)}
          </p>
          {report.incomeDeltaPct !== null && (
            <p className="text-[10px] text-slate-400 mt-1">
              {report.incomeDeltaPct >= 0 ? `+${report.incomeDeltaPct}%` : `${report.incomeDeltaPct}%`} vs bulan lalu
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Pengeluaran</span>
            <TrendingDown size={14} className="text-rose-500" />
          </div>
          <p className="text-base font-extrabold font-mono text-rose-600 dark:text-rose-400 mt-1">
            {formatCompactIDR(report.totalExpense, hideBalance)}
          </p>
          {report.expenseDeltaPct !== null && (
            <p className="text-[10px] text-slate-400 mt-1">
              {report.expenseDeltaPct >= 0 ? `+${report.expenseDeltaPct}%` : `${report.expenseDeltaPct}%`} vs bulan lalu
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-3.5 shadow-sm">
          <span className="text-[11px] font-bold text-slate-500">Net Cashflow</span>
          <p
            className={`text-base font-extrabold font-mono mt-1 ${
              report.netCashflow >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-rose-600'
            }`}
          >
            {report.netCashflow >= 0 ? '+' : ''}
            {formatCompactIDR(report.netCashflow, hideBalance)}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">
            {report.netCashflow >= 0 ? 'Surplus' : 'Defisit'} • {report.txCount} transaksi
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-3.5 shadow-sm">
          <span className="text-[11px] font-bold text-slate-500">Savings Rate</span>
          <p className="text-base font-extrabold font-mono text-slate-900 dark:text-white mt-1">
            {report.savingsRatePct}%
          </p>
          <p className="text-[10px] text-slate-400 mt-1">
            Rasio tabungan dari pemasukan
          </p>
        </div>
      </div>

      {/* Category Breakdown Donut Chart */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <h3 className="text-xs font-extrabold text-slate-800 dark:text-white">
          Komposisi Pengeluaran per Kategori
        </h3>
        {report.expenseByCategory.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            Belum ada pengeluaran tercatat di bulan ini.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={report.expenseByCategory}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {report.expenseByCategory.map((item) => (
                      <Cell key={item.categoryId} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number) => formatIDR(val, hideBalance)}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2">
              {report.expenseByCategory.map((cat) => (
                <div key={cat.categoryId} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name} ({cat.pct}%)
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatIDR(cat.amount, hideBalance)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${cat.pct}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 6-Month Cashflow Trend */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <h3 className="text-xs font-extrabold text-slate-800 dark:text-white">
          Tren 6 Bulan Terakhir (Masuk vs Keluar)
        </h3>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sixMonthTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis
                tick={{ fontSize: 10 }}
                width={48}
                tickFormatter={(v) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(0)}jt` : `${Math.round(v / 1000)}k`)}
              />
              <Tooltip formatter={(val: number) => formatIDR(val, hideBalance)} />
              <Bar dataKey="income" name="Pemasukan" fill="#10b981" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expense" name="Pengeluaran" fill="#f43f5e" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Monthly Budgets */}
      {budgetProgress.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
          <h3 className="text-xs font-extrabold text-slate-800 dark:text-white">
            Kontrol Budget Bulanan
          </h3>
          <div className="space-y-3">
            {budgetProgress.map((b) => (
              <div key={b.category.id} className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {b.category.name}
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      b.status === 'over'
                        ? 'text-rose-600'
                        : b.status === 'warning'
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                    }`}
                  >
                    {formatCompactIDR(b.spent, hideBalance)} / {formatCompactIDR(b.limit, hideBalance)} ({b.pct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      b.status === 'over'
                        ? 'bg-rose-500'
                        : b.status === 'warning'
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(100, b.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
