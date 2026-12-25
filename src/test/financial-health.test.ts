import { describe, expect, it } from 'vitest';
import { calculateFinancialHealth } from '@/lib/financial-health';
import type {
  FinanceCategory,
  FinanceSavingsGoal,
  FinanceTransaction,
  FinanceWalletWithBalance,
} from '@/types/finance';

const baseWallet: FinanceWalletWithBalance = {
  id: 'w1',
  user_id: 'u1',
  name: 'Gaji',
  wallet_type: 'salary',
  initial_balance: 10_000_000,
  current_balance: 10_000_000,
  color: '#0284c7',
  icon: 'bank',
  is_archived: false,
  sort_order: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const expenseCat: FinanceCategory = {
  id: 'c1',
  user_id: 'u1',
  name: 'Makan',
  type: 'expense',
  icon: 'utensils',
  color: '#f97316',
  monthly_budget: 3_000_000,
  is_default: false,
  sort_order: 1,
  created_at: '2026-01-01T00:00:00Z',
};

const goal: FinanceSavingsGoal = {
  id: 'g1',
  user_id: 'u1',
  title: 'Dana Darurat',
  target_amount: 10_000_000,
  current_amount: 8_000_000,
  target_date: null,
  wallet_id: 'w1',
  color: '#0284c7',
  icon: 'target',
  status: 'active',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('calculateFinancialHealth', () => {
  it('returns 0 and Belum Ada Data when user has no records', () => {
    const res = calculateFinancialHealth({
      transactions: [],
      categories: [],
      wallets: [],
      goals: [],
      monthlyBudgetLimit: 0,
      monthKey: '2026-12',
    });
    expect(res.hasData).toBe(false);
    expect(res.score).toBe(0);
    expect(res.label).toBe('Belum Ada Data');
  });

  it('scores healthy finances highly using real-time metrics', () => {
    const txs: FinanceTransaction[] = [
      {
        id: 't1',
        user_id: 'u1',
        type: 'income',
        amount: 6_000_000,
        wallet_id: 'w1',
        destination_wallet_id: null,
        category_id: null,
        merchant: 'Gaji',
        notes: null,
        occurred_at: '2026-12-05T10:00:00Z',
        receipt_path: null,
        receipt_url: null,
        ocr_raw: null,
        created_at: '2026-12-05T10:00:00Z',
        updated_at: '2026-12-05T10:00:00Z',
      },
      {
        id: 't2',
        user_id: 'u1',
        type: 'expense',
        amount: 2_000_000,
        wallet_id: 'w1',
        destination_wallet_id: null,
        category_id: 'c1',
        merchant: 'Belanja',
        notes: null,
        occurred_at: '2026-12-10T10:00:00Z',
        receipt_path: null,
        receipt_url: null,
        ocr_raw: null,
        created_at: '2026-12-10T10:00:00Z',
        updated_at: '2026-12-10T10:00:00Z',
      },
    ];

    const res = calculateFinancialHealth({
      transactions: txs,
      categories: [expenseCat],
      wallets: [baseWallet],
      goals: [goal],
      monthlyBudgetLimit: 3_500_000,
      monthKey: '2026-12',
    });

    expect(res.hasData).toBe(true);
    expect(res.score).toBe(96); // 35 cashflow + 25 budget + 16 goals + 20 liquidity
    expect(res.label).toBe('Sangat Sehat');
  });

  it('penalizes deficit and over-budget spending accurately', () => {
    const txs: FinanceTransaction[] = [
      {
        id: 't1',
        user_id: 'u1',
        type: 'income',
        amount: 1_000_000,
        wallet_id: 'w1',
        destination_wallet_id: null,
        category_id: null,
        merchant: 'Freelance',
        notes: null,
        occurred_at: '2026-12-05T10:00:00Z',
        receipt_path: null,
        receipt_url: null,
        ocr_raw: null,
        created_at: '2026-12-05T10:00:00Z',
        updated_at: '2026-12-05T10:00:00Z',
      },
      {
        id: 't2',
        user_id: 'u1',
        type: 'expense',
        amount: 3_000_000,
        wallet_id: 'w1',
        destination_wallet_id: null,
        category_id: 'c1',
        merchant: 'Tagihan',
        notes: null,
        occurred_at: '2026-12-10T10:00:00Z',
        receipt_path: null,
        receipt_url: null,
        ocr_raw: null,
        created_at: '2026-12-10T10:00:00Z',
        updated_at: '2026-12-10T10:00:00Z',
      },
    ];

    const res = calculateFinancialHealth({
      transactions: txs,
      categories: [expenseCat],
      wallets: [{ ...baseWallet, current_balance: 500_000 }],
      goals: [],
      monthlyBudgetLimit: 2_000_000,
      monthKey: '2026-12',
    });

    expect(res.score).toBe(6); // 0 cashflow + 0 budget + 0 goals + 6 liquidity
    expect(res.label).toBe('Butuh Evaluasi');
  });
});
