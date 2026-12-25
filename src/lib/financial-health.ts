import type {
  FinanceCategory,
  FinanceSavingsGoal,
  FinanceTransaction,
  FinanceWalletWithBalance,
} from '@/types/finance';
import { getMonthKey } from '@/lib/format';
import { buildMonthlyReport } from '@/lib/reports';

export interface FinancialHealthPillar {
  id: 'cashflow' | 'budget' | 'goals' | 'liquidity';
  label: string;
  score: number;
  maxScore: number;
  detail: string;
  status: 'good' | 'warn' | 'bad' | 'empty';
}

export interface FinancialHealthResult {
  score: number;
  label: string;
  summary: string;
  hasData: boolean;
  tone: 'emerald' | 'sky' | 'amber' | 'rose' | 'slate';
  pillars: FinancialHealthPillar[];
}

export function calculateFinancialHealth(params: {
  transactions: FinanceTransaction[];
  categories: FinanceCategory[];
  wallets: FinanceWalletWithBalance[];
  goals: FinanceSavingsGoal[];
  monthlyBudgetLimit: number;
  monthKey?: string;
}): FinancialHealthResult {
  const {
    transactions,
    categories,
    wallets,
    goals,
    monthlyBudgetLimit,
    monthKey = getMonthKey(),
  } = params;

  const activeWallets = wallets.filter((w) => !w.is_archived);
  const totalNetBalance = activeWallets.reduce(
    (sum, w) => sum + (Number(w.current_balance) || 0),
    0
  );

  const report = buildMonthlyReport(transactions, categories, monthKey);
  const categoryBudgetSum = categories
    .filter((c) => c.type === 'expense')
    .reduce((sum, c) => sum + (Number(c.monthly_budget) || 0), 0);
  const effectiveBudget =
    monthlyBudgetLimit > 0 ? monthlyBudgetLimit : categoryBudgetSum;

  const monthTxCount = report.txCount;
  const hasAnyData =
    monthTxCount > 0 ||
    transactions.length > 0 ||
    activeWallets.length > 0 ||
    goals.length > 0 ||
    effectiveBudget > 0;

  // 1. Cashflow & Savings Rate (0..35)
  let cashflowScore = 0;
  let cashflowDetail = 'Belum ada transaksi bulan ini';
  let cashflowStatus: FinancialHealthPillar['status'] = 'empty';

  if (report.totalIncome > 0) {
    const rate = report.savingsRatePct;
    if (rate >= 30) {
      cashflowScore = 35;
      cashflowStatus = 'good';
    } else if (rate >= 20) {
      cashflowScore = 30;
      cashflowStatus = 'good';
    } else if (rate >= 10) {
      cashflowScore = 22;
      cashflowStatus = 'warn';
    } else if (rate >= 0) {
      cashflowScore = 15;
      cashflowStatus = 'warn';
    } else {
      cashflowScore = Math.max(0, Math.round(15 + rate * 0.3));
      cashflowStatus = 'bad';
    }
    cashflowDetail =
      rate >= 0
        ? `Savings rate bulan ini ${rate}%`
        : `Pengeluaran melebihi pemasukan (${rate}%)`;
  } else if (report.totalExpense > 0) {
    cashflowScore = 0;
    cashflowStatus = 'bad';
    cashflowDetail = 'Ada pengeluaran, belum ada pemasukan bulan ini';
  }

  // 2. Kontrol Budget Bulanan (0..25)
  let budgetScore = 0;
  let budgetDetail = 'Atur limit budget bulanan';
  let budgetStatus: FinancialHealthPillar['status'] = 'empty';

  if (effectiveBudget > 0) {
    const ratio = report.totalExpense / effectiveBudget;
    const pct = Math.round(ratio * 100);
    if (ratio <= 0.7) {
      budgetScore = 25;
      budgetStatus = 'good';
      budgetDetail = `Terpakai ${pct}% dari budget (aman)`;
    } else if (ratio <= 0.85) {
      budgetScore = 20;
      budgetStatus = 'good';
      budgetDetail = `Terpakai ${pct}% dari budget`;
    } else if (ratio <= 1.0) {
      budgetScore = 13;
      budgetStatus = 'warn';
      budgetDetail = `Terpakai ${pct}%, hampir menyentuh limit`;
    } else {
      budgetScore = Math.max(0, Math.round(13 - (ratio - 1) * 26));
      budgetStatus = 'bad';
      budgetDetail = `Melebihi budget (${pct}%)`;
    }
  } else if (report.totalExpense > 0) {
    budgetScore = 8;
    budgetStatus = 'warn';
    budgetDetail = 'Belum ada batas budget bulanan';
  }

  // 3. Progres Target Tabungan (0..20)
  let goalsScore = 0;
  let goalsDetail = 'Belum ada target tabungan';
  let goalsStatus: FinancialHealthPillar['status'] = 'empty';

  const validGoals = goals.filter((g) => Number(g.target_amount) > 0);
  if (validGoals.length > 0) {
    const avgRatio =
      validGoals.reduce((sum, g) => {
        const current = Math.max(0, Number(g.current_amount) || 0);
        const target = Number(g.target_amount) || 1;
        return sum + Math.min(1, current / target);
      }, 0) / validGoals.length;
    const avgPct = Math.round(avgRatio * 100);
    goalsScore = Math.round(avgRatio * 20);
    if (goalsScore === 0 && validGoals.some((g) => g.current_amount > 0)) {
      goalsScore = 1;
    }
    goalsStatus = avgPct >= 60 ? 'good' : avgPct >= 20 ? 'warn' : 'bad';
    goalsDetail = `Rata-rata progres ${avgPct}% dari ${validGoals.length} target`;
  }

  // 4. Likuiditas & Cadangan Saldo (0..20)
  let liquidityScore = 0;
  let liquidityDetail = 'Tambahkan sumber dana aktif';
  let liquidityStatus: FinancialHealthPillar['status'] = 'empty';

  if (activeWallets.length > 0) {
    if (totalNetBalance <= 0) {
      liquidityScore = 0;
      liquidityStatus = 'bad';
      liquidityDetail = 'Total saldo sumber dana belum positif';
    } else if (report.totalExpense > 0) {
      const runwayMonths = totalNetBalance / report.totalExpense;
      if (runwayMonths >= 3) {
        liquidityScore = 20;
        liquidityStatus = 'good';
      } else if (runwayMonths >= 1) {
        liquidityScore = 15;
        liquidityStatus = 'good';
      } else if (runwayMonths >= 0.5) {
        liquidityScore = 10;
        liquidityStatus = 'warn';
      } else {
        liquidityScore = 6;
        liquidityStatus = 'warn';
      }
      liquidityDetail = `Ketahanan saldo ~${runwayMonths.toFixed(1)} bulan`;
    } else {
      liquidityScore = 16;
      liquidityStatus = 'good';
      liquidityDetail = 'Saldo aktif positif (belum ada beban bulan ini)';
    }
  }

  const score = Math.min(
    100,
    Math.max(0, cashflowScore + budgetScore + goalsScore + liquidityScore)
  );

  let label = 'Belum Ada Data';
  let summary = 'Mulai catat transaksi, sumber dana, atau budget untuk menghitung skor secara real-time.';
  let tone: FinancialHealthResult['tone'] = 'slate';

  if (hasAnyData) {
    if (score >= 80) {
      label = 'Sangat Sehat';
      summary = 'Arus kas, budget, dan tabunganmu sangat terjaga bulan ini.';
      tone = 'emerald';
    } else if (score >= 60) {
      label = 'Sehat & Terkontrol';
      summary = 'Kondisi keuangan stabil. Tingkatkan progres target atau savings rate.';
      tone = 'sky';
    } else if (score >= 40) {
      label = 'Perlu Perhatian';
      summary = 'Beberapa indikator masih bisa dioptimalkan agar lebih aman.';
      tone = 'amber';
    } else {
      label = 'Butuh Evaluasi';
      summary = 'Periksa pengeluaran, pemasukan, dan limit budget bulan ini.';
      tone = 'rose';
    }
  }

  return {
    score,
    label,
    summary,
    hasData: hasAnyData,
    tone,
    pillars: [
      {
        id: 'cashflow',
        label: 'Arus Kas & Savings',
        score: cashflowScore,
        maxScore: 35,
        detail: cashflowDetail,
        status: cashflowStatus,
      },
      {
        id: 'budget',
        label: 'Kontrol Budget',
        score: budgetScore,
        maxScore: 25,
        detail: budgetDetail,
        status: budgetStatus,
      },
      {
        id: 'goals',
        label: 'Target Tabungan',
        score: goalsScore,
        maxScore: 20,
        detail: goalsDetail,
        status: goalsStatus,
      },
      {
        id: 'liquidity',
        label: 'Cadangan Saldo',
        score: liquidityScore,
        maxScore: 20,
        detail: liquidityDetail,
        status: liquidityStatus,
      },
    ],
  };
}
