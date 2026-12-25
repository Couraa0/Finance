import { formatDateTimeID, getMonthKey, shiftMonthKey } from '@/lib/format';
import type { FinanceCategory, FinanceTransaction, FinanceWallet } from '@/types/finance';

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  amount: number;
  pct: number;
  count: number;
}

export interface DailyFlowPoint {
  day: string;
  income: number;
  expense: number;
}

export interface MonthlyReportSummary {
  monthKey: string;
  totalIncome: number;
  totalExpense: number;
  totalTransfer: number;
  netCashflow: number;
  savingsRatePct: number;
  txCount: number;
  prevIncome: number;
  prevExpense: number;
  incomeDeltaPct: number | null;
  expenseDeltaPct: number | null;
  expenseByCategory: CategoryBreakdownItem[];
  dailySeries: DailyFlowPoint[];
  topExpenses: FinanceTransaction[];
}

export interface BudgetProgressItem {
  category: FinanceCategory;
  spent: number;
  limit: number;
  pct: number;
  status: 'safe' | 'warning' | 'over';
}

function pctChange(curr: number, prev: number): number | null {
  if (prev <= 0) return curr > 0 ? 100 : null;
  return Math.round(((curr - prev) / prev) * 1000) / 10;
}

export function buildMonthlyReport(
  transactions: FinanceTransaction[],
  categories: FinanceCategory[],
  monthKey: string
): MonthlyReportSummary {
  const prevKey = shiftMonthKey(monthKey, -1);
  const catMap = new Map<string, FinanceCategory>();
  for (const c of categories) catMap.set(c.id, c);

  const monthTx = transactions.filter((t) => getMonthKey(t.occurred_at) === monthKey);
  const prevTx = transactions.filter((t) => getMonthKey(t.occurred_at) === prevKey);

  let totalIncome = 0;
  let totalExpense = 0;
  let totalTransfer = 0;

  const expenseMap = new Map<string, { amount: number; count: number }>();

  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const dailyMap = new Map<number, { income: number; expense: number }>();
  for (let d = 1; d <= daysInMonth; d += 1) {
    dailyMap.set(d, { income: 0, expense: 0 });
  }

  for (const tx of monthTx) {
    const amt = Number(tx.amount) || 0;
    const dayNum = new Date(tx.occurred_at).getDate();
    const bucket = dailyMap.get(dayNum);

    if (tx.type === 'income') {
      totalIncome += amt;
      if (bucket) bucket.income += amt;
    } else if (tx.type === 'expense') {
      totalExpense += amt;
      if (bucket) bucket.expense += amt;
      const cid = tx.category_id || '__uncategorized__';
      const curr = expenseMap.get(cid) || { amount: 0, count: 0 };
      curr.amount += amt;
      curr.count += 1;
      expenseMap.set(cid, curr);
    } else if (tx.type === 'transfer') {
      totalTransfer += amt;
    }
  }

  let prevIncome = 0;
  let prevExpense = 0;
  for (const tx of prevTx) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income') prevIncome += amt;
    else if (tx.type === 'expense') prevExpense += amt;
  }

  const netCashflow = totalIncome - totalExpense;
  const savingsRatePct =
    totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 1000) / 10 : 0;

  const expenseByCategory: CategoryBreakdownItem[] = Array.from(expenseMap.entries())
    .map(([cid, info]) => {
      const cat = catMap.get(cid);
      return {
        categoryId: cid,
        name: cat?.name || 'Lainnya',
        color: cat?.color || '#64748b',
        amount: info.amount,
        count: info.count,
        pct: totalExpense > 0 ? Math.round((info.amount / totalExpense) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const dailySeries: DailyFlowPoint[] = Array.from(dailyMap.entries()).map(([day, val]) => ({
    day: String(day),
    income: val.income,
    expense: val.expense,
  }));

  const topExpenses = monthTx
    .filter((t) => t.type === 'expense')
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  return {
    monthKey,
    totalIncome,
    totalExpense,
    totalTransfer,
    netCashflow,
    savingsRatePct,
    txCount: monthTx.length,
    prevIncome,
    prevExpense,
    incomeDeltaPct: pctChange(totalIncome, prevIncome),
    expenseDeltaPct: pctChange(totalExpense, prevExpense),
    expenseByCategory,
    dailySeries,
    topExpenses,
  };
}

export function buildMultiMonthTrend(
  transactions: FinanceTransaction[],
  anchorMonthKey: string,
  count = 6
): Array<{ month: string; monthKey: string; income: number; expense: number; net: number }> {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    keys.push(shiftMonthKey(anchorMonthKey, -i));
  }

  return keys.map((k) => {
    let income = 0;
    let expense = 0;
    for (const t of transactions) {
      if (getMonthKey(t.occurred_at) !== k) continue;
      if (t.type === 'income') income += Number(t.amount) || 0;
      else if (t.type === 'expense') expense += Number(t.amount) || 0;
    }
    const [y, m] = k.split('-').map(Number);
    const shortLabel = new Date(y, (m || 1) - 1, 1).toLocaleDateString('id-ID', {
      month: 'short',
    });
    return {
      month: shortLabel,
      monthKey: k,
      income,
      expense,
      net: income - expense,
    };
  });
}

export function buildBudgetProgress(
  transactions: FinanceTransaction[],
  categories: FinanceCategory[],
  monthKey: string
): BudgetProgressItem[] {
  const spentMap = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== 'expense' || !t.category_id) continue;
    if (getMonthKey(t.occurred_at) !== monthKey) continue;
    spentMap.set(t.category_id, (spentMap.get(t.category_id) ?? 0) + (Number(t.amount) || 0));
  }

  return categories
    .filter((c) => c.type === 'expense' && Number(c.monthly_budget) > 0)
    .map((category) => {
      const spent = spentMap.get(category.id) ?? 0;
      const limit = Number(category.monthly_budget);
      const pct = Math.min(999, Math.round((spent / limit) * 100));
      const status: 'safe' | 'warning' | 'over' =
        pct >= 100 ? 'over' : pct >= 80 ? 'warning' : 'safe';
      return { category, spent, limit, pct, status };
    })
    .sort((a, b) => b.pct - a.pct);
}

export function buildTransactionsCSV(
  transactions: FinanceTransaction[],
  wallets: FinanceWallet[],
  categories: FinanceCategory[]
): string {
  const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const header = ['Tanggal', 'Tipe', 'Nominal (IDR)', 'Sumber Dana', 'Tujuan Transfer', 'Kategori', 'Merchant', 'Catatan', 'Punya Struk'];
  const rows = transactions.map((t) => [
    esc(formatDateTimeID(t.occurred_at)),
    esc(t.type),
    String(t.amount),
    esc(walletMap.get(t.wallet_id) || '-'),
    esc(t.destination_wallet_id ? walletMap.get(t.destination_wallet_id) || '-' : '-'),
    esc(t.category_id ? catMap.get(t.category_id) || '-' : '-'),
    esc(t.merchant || '-'),
    esc(t.notes || ''),
    esc(t.receipt_path ? 'Ya' : 'Tidak'),
  ]);

  return '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
