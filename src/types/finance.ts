export type WalletType = 'salary' | 'savings' | 'bank' | 'ewallet' | 'cash';
export type TransactionType = 'income' | 'expense' | 'transfer';
export type CategoryType = 'income' | 'expense';
export type GoalStatus = 'active' | 'completed' | 'paused';
export type ContributionType = 'deposit' | 'withdraw';
export type RecurringFrequency = 'monthly' | 'weekly';
export type ThemePreference = 'blue' | 'green' | 'black' | 'pink';

export interface FinanceProfile {
  id: string;
  full_name: string;
  email?: string | null;
  avatar_color: string;
  created_at: string;
  updated_at: string;
}

export interface SavedQuickAccount {
  id: string;
  email: string;
  fullName: string;
  avatarColor: string;
  lastUsedAt: string;
}

export interface FinanceWallet {
  id: string;
  user_id?: string;
  name: string;
  wallet_type: WalletType;
  initial_balance: number;
  color: string;
  icon: string;
  is_archived: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface WalletWithBalance extends FinanceWallet {
  current_balance: number;
}

export interface FinanceCategory {
  id: string;
  user_id?: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  monthly_budget: number;
  is_default: boolean;
  sort_order: number;
  created_at: string;
}

export interface ReceiptOcrItem {
  name: string;
  price?: number;
  qty?: number;
}

export interface ReceiptOcrResult {
  amount?: number;
  merchant?: string;
  occurred_at?: string;
  notes?: string;
  suggested_category?: string;
  items?: ReceiptOcrItem[];
  confidence?: 'ai' | 'heuristic';
  raw_text?: string;
  error_message?: string;
}

export interface FinanceTransaction {
  id: string;
  user_id?: string;
  type: TransactionType;
  amount: number;
  wallet_id: string;
  destination_wallet_id?: string | null;
  category_id?: string | null;
  merchant?: string | null;
  notes?: string | null;
  occurred_at: string;
  receipt_path?: string | null;
  receipt_url?: string | null;
  ocr_raw?: ReceiptOcrResult | null;
  created_at: string;
  updated_at: string;
}

export interface FinanceSavingsGoal {
  id: string;
  user_id?: string;
  title: string;
  target_amount: number;
  current_amount: number;
  target_date?: string | null;
  wallet_id?: string | null;
  color: string;
  icon: string;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface FinanceGoalContribution {
  id: string;
  user_id?: string;
  goal_id: string;
  wallet_id?: string | null;
  transaction_id?: string | null;
  amount: number;
  type: ContributionType;
  notes?: string | null;
  occurred_at: string;
  created_at: string;
}

export interface FinanceRecurringRule {
  id: string;
  user_id?: string;
  title: string;
  type: CategoryType;
  amount: number;
  wallet_id: string;
  category_id?: string | null;
  frequency: RecurringFrequency;
  day_of_month: number;
  next_due_date: string;
  last_recorded_at?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface FinanceSettings {
  user_id: string;
  pin_hash: string;
  pin_salt: string;
  auto_lock_minutes: number;
  currency: string;
  theme: ThemePreference;
  monthly_budget_limit?: number;
  hide_balance_default: boolean;
  updated_at: string;
}

export interface FinanceMonthlySummaryRow {
  user_id: string;
  month_key: string;
  total_income: number;
  total_expense: number;
  net_cashflow: number;
  transaction_count: number;
}
