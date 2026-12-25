import { describe, expect, it } from 'vitest';
import { computeWalletBalances } from '@/lib/finance-db';
import { buildBudgetProgress, buildMonthlyReport } from '@/lib/reports';
import type { FinanceCategory, FinanceTransaction, FinanceWallet } from '@/types/finance';

const wallets: FinanceWallet[] = [
  {
    id: 'w-salary',
    name: 'Gaji',
    wallet_type: 'salary',
    initial_balance: 1_000_000,
    color: '#0284c7',
    icon: 'salary',
    is_archived: false,
    sort_order: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'w-savings',
    name: 'Tabungan',
    wallet_type: 'savings',
    initial_balance: 2_000_000,
    color: '#059669',
    icon: 'savings',
    is_archived: false,
    sort_order: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const categories: FinanceCategory[] = [
  {
    id: 'c-food',
    name: 'Makan & Minum',
    type: 'expense',
    icon: 'utensils',
    color: '#f59e0b',
    monthly_budget: 1_000_000,
    is_default: true,
    sort_order: 1,
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'c-sal',
    name: 'Gaji',
    type: 'income',
    icon: 'briefcase',
    color: '#059669',
    monthly_budget: 0,
    is_default: true,
    sort_order: 0,
    created_at: '2026-01-01T00:00:00Z',
  },
];

const transactions: FinanceTransaction[] = [
  {
    id: 't1',
    type: 'income',
    amount: 8_000_000,
    wallet_id: 'w-salary',
    category_id: 'c-sal',
    occurred_at: '2026-12-05T09:00:00.000Z',
    created_at: '2026-12-05T09:00:00.000Z',
    updated_at: '2026-12-05T09:00:00.000Z',
  },
  {
    id: 't2',
    type: 'expense',
    amount: 850_000,
    wallet_id: 'w-salary',
    category_id: 'c-food',
    merchant: 'Supermarket',
    occurred_at: '2026-12-10T12:00:00.000Z',
    created_at: '2026-12-10T12:00:00.000Z',
    updated_at: '2026-12-10T12:00:00.000Z',
  },
  {
    id: 't3',
    type: 'transfer',
    amount: 3_000_000,
    wallet_id: 'w-salary',
    destination_wallet_id: 'w-savings',
    occurred_at: '2026-12-12T12:00:00.000Z',
    created_at: '2026-12-12T12:00:00.000Z',
    updated_at: '2026-12-12T12:00:00.000Z',
  },
];

describe('Wallet Balances & Monthly Financial Reports', () => {
  it('computes real-time balances across income, expense, and wallet transfers', () => {
    const computed = computeWalletBalances(wallets, transactions);
    const salary = computed.find((w) => w.id === 'w-salary');
    const savings = computed.find((w) => w.id === 'w-savings');

    // 1_000_000 + 8_000_000 - 850_000 - 3_000_000 = 5_150_000
    expect(salary?.current_balance).toBe(5_150_000);
    // 2_000_000 + 3_000_000 = 5_000_000
    expect(savings?.current_balance).toBe(5_000_000);
  });

  it('builds monthly income/expense/cashflow and budget utilization accurately', () => {
    const report = buildMonthlyReport(transactions, categories, '2026-12');
    expect(report.totalIncome).toBe(8_000_000);
    expect(report.totalExpense).toBe(850_000);
    expect(report.netCashflow).toBe(7_150_000);
    expect(report.totalTransfer).toBe(3_000_000);

    const budgets = buildBudgetProgress(transactions, categories, '2026-12');
    expect(budgets).toHaveLength(1);
    expect(budgets[0].pct).toBe(85);
    expect(budgets[0].status).toBe('warning');
  });
});
