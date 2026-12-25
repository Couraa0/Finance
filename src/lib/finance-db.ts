import type { User } from '@supabase/supabase-js';
import { RECEIPT_BUCKET, supabase } from '@/lib/supabase';
import type {
  ContributionType,
  FinanceCategory,
  FinanceGoalContribution,
  FinanceProfile,
  FinanceRecurringRule,
  FinanceSavingsGoal,
  FinanceSettings,
  FinanceTransaction,
  FinanceWallet,
  WalletWithBalance,
} from '@/types/finance';

export const DEFAULT_CATEGORY_SEED: Array<
  Omit<FinanceCategory, 'id' | 'user_id' | 'created_at'>
> = [
  { name: 'Gaji', type: 'income', icon: 'briefcase', color: '#059669', monthly_budget: 0, is_default: true, sort_order: 1 },
  { name: 'Freelance / Proyek', type: 'income', icon: 'laptop', color: '#0284c7', monthly_budget: 0, is_default: true, sort_order: 2 },
  { name: 'Bonus & Hadiah', type: 'income', icon: 'gift', color: '#8b5cf6', monthly_budget: 0, is_default: true, sort_order: 3 },
  { name: 'Imbal Hasil / Investasi', type: 'income', icon: 'trending-up', color: '#0d9488', monthly_budget: 0, is_default: true, sort_order: 4 },
  { name: 'Lainnya (Masuk)', type: 'income', icon: 'plus-circle', color: '#64748b', monthly_budget: 0, is_default: true, sort_order: 5 },
  { name: 'Makan & Minum', type: 'expense', icon: 'utensils', color: '#f59e0b', monthly_budget: 1500000, is_default: true, sort_order: 10 },
  { name: 'Transportasi', type: 'expense', icon: 'car', color: '#0ea5e9', monthly_budget: 700000, is_default: true, sort_order: 11 },
  { name: 'Belanja Harian', type: 'expense', icon: 'shopping-bag', color: '#ec4899', monthly_budget: 1000000, is_default: true, sort_order: 12 },
  { name: 'Tagihan & Internet', type: 'expense', icon: 'zap', color: '#6366f1', monthly_budget: 800000, is_default: true, sort_order: 13 },
  { name: 'Hiburan & Nongkrong', type: 'expense', icon: 'sparkles', color: '#8b5cf6', monthly_budget: 500000, is_default: true, sort_order: 14 },
  { name: 'Kesehatan', type: 'expense', icon: 'heart-pulse', color: '#ef4444', monthly_budget: 400000, is_default: true, sort_order: 15 },
  { name: 'Pendidikan & Tools', type: 'expense', icon: 'book-open', color: '#0284c7', monthly_budget: 500000, is_default: true, sort_order: 16 },
  { name: 'Lainnya (Keluar)', type: 'expense', icon: 'receipt', color: '#64748b', monthly_budget: 0, is_default: true, sort_order: 17 },
];

export function isTableMissingError(err: unknown): boolean {
  const e = err as { code?: string; message?: string; status?: number } | null;
  if (!e) return false;
  return (
    e.code === '42P01' ||
    e.code === 'PGRST205' ||
    e.code === '42703' ||
    (typeof e.message === 'string' &&
      (e.message.includes('does not exist') || e.message.includes('Could not find the table')))
  );
}

/**
 * Hitung saldo real-time seluruh sumber dana dari saldo awal + mutasi transaksi.
 */
export function computeWalletBalances(
  wallets: FinanceWallet[],
  transactions: FinanceTransaction[]
): WalletWithBalance[] {
  const balanceMap = new Map<string, number>();
  for (const w of wallets) {
    balanceMap.set(w.id, Number(w.initial_balance) || 0);
  }

  for (const tx of transactions) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income') {
      balanceMap.set(tx.wallet_id, (balanceMap.get(tx.wallet_id) ?? 0) + amt);
    } else if (tx.type === 'expense') {
      balanceMap.set(tx.wallet_id, (balanceMap.get(tx.wallet_id) ?? 0) - amt);
    } else if (tx.type === 'transfer') {
      balanceMap.set(tx.wallet_id, (balanceMap.get(tx.wallet_id) ?? 0) - amt);
      if (tx.destination_wallet_id) {
        balanceMap.set(
          tx.destination_wallet_id,
          (balanceMap.get(tx.destination_wallet_id) ?? 0) + amt
        );
      }
    }
  }

  return wallets.map((w) => ({
    ...w,
    current_balance: balanceMap.get(w.id) ?? 0,
  }));
}

// ---------- Profiles (Auto-detect User Session) ----------
export async function getOrCreateFinanceProfile(user: User): Promise<FinanceProfile> {
  const { data: existing, error: readErr } = await supabase
    .from('finance_profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (readErr) throw readErr;
  if (existing) return existing as FinanceProfile;

  const metaName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    (user.email ? user.email.split('@')[0] : 'Pengguna');

  const { data: inserted, error: insErr } = await supabase
    .from('finance_profiles')
    .upsert(
      {
        id: user.id,
        full_name: metaName.trim() || 'Pengguna',
        email: user.email || null,
        avatar_color: '#0284c7',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select()
    .single();

  if (insErr) throw insErr;
  return inserted as FinanceProfile;
}

export async function updateFinanceProfile(
  userId: string,
  updates: Partial<Pick<FinanceProfile, 'full_name' | 'avatar_color'>>
): Promise<FinanceProfile> {
  const { data, error } = await supabase
    .from('finance_profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data as FinanceProfile;
}

// ---------- Wallets ----------
export async function getWallets(userId: string): Promise<FinanceWallet[]> {
  const { data, error } = await supabase
    .from('finance_wallets')
    .select('*')
    .eq('user_id', userId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data || []) as FinanceWallet[];
}

export async function createWallet(
  userId: string,
  input: Omit<FinanceWallet, 'id' | 'user_id' | 'created_at' | 'updated_at'>
): Promise<FinanceWallet> {
  const { data, error } = await supabase
    .from('finance_wallets')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw error;
  return data as FinanceWallet;
}

export async function updateWallet(
  id: string,
  updates: Partial<Omit<FinanceWallet, 'id' | 'user_id' | 'created_at'>>
): Promise<FinanceWallet> {
  const { data, error } = await supabase
    .from('finance_wallets')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as FinanceWallet;
}

export async function deleteWallet(id: string): Promise<void> {
  const { error } = await supabase.from('finance_wallets').delete().eq('id', id);
  if (error) throw error;
}

// ---------- Categories (Auto-seed per user) ----------
export async function getCategories(userId: string): Promise<FinanceCategory[]> {
  const { data, error } = await supabase
    .from('finance_categories')
    .select('*')
    .eq('user_id', userId)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;

  const list = (data || []) as FinanceCategory[];
  if (list.length > 0) return list;

  // Auto-seed kategori standar untuk user baru
  const rowsToInsert = DEFAULT_CATEGORY_SEED.map((c) => ({ ...c, user_id: userId }));
  const { data: seeded, error: seedErr } = await supabase
    .from('finance_categories')
    .insert(rowsToInsert)
    .select()
    .order('sort_order', { ascending: true });
  if (seedErr) throw seedErr;
  return (seeded || []) as FinanceCategory[];
}

export async function createCategory(
  userId: string,
  input: Omit<FinanceCategory, 'id' | 'user_id' | 'created_at'>
): Promise<FinanceCategory> {
  const { data, error } = await supabase
    .from('finance_categories')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw error;
  return data as FinanceCategory;
}

export async function updateCategory(
  id: string,
  updates: Partial<Omit<FinanceCategory, 'id' | 'user_id' | 'created_at'>>
): Promise<FinanceCategory> {
  const { data, error } = await supabase
    .from('finance_categories')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as FinanceCategory;
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await supabase.from('finance_categories').delete().eq('id', id);
  if (error) throw error;
}

// ---------- Transactions & Per-User Private Receipts ----------
export async function getTransactions(userId: string): Promise<FinanceTransaction[]> {
  const { data, error } = await supabase
    .from('finance_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('occurred_at', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as FinanceTransaction[];
}

export async function uploadReceiptFile(
  userId: string,
  file: Blob,
  fileNameHint = 'receipt.jpg'
): Promise<string> {
  const ext = fileNameHint.split('.').pop()?.toLowerCase() || 'jpg';
  const safeExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? ext : 'jpg';
  const path = `${userId}/${new Date().toISOString().slice(0, 7)}/${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}.${safeExt}`;

  const { error } = await supabase.storage.from(RECEIPT_BUCKET).upload(path, file, {
    contentType: file.type || 'image/jpeg',
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export async function getReceiptSignedUrl(path: string): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage
    .from(RECEIPT_BUCKET)
    .createSignedUrl(path, 60 * 60);
  if (error) return null;
  return data?.signedUrl || null;
}

export async function createTransaction(
  userId: string,
  input: Omit<FinanceTransaction, 'id' | 'user_id' | 'created_at' | 'updated_at'>
): Promise<FinanceTransaction> {
  const { data, error } = await supabase
    .from('finance_transactions')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw error;
  return data as FinanceTransaction;
}

export async function updateTransaction(
  id: string,
  updates: Partial<Omit<FinanceTransaction, 'id' | 'user_id' | 'created_at'>>
): Promise<FinanceTransaction> {
  const { data, error } = await supabase
    .from('finance_transactions')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as FinanceTransaction;
}

export async function deleteTransaction(id: string, receiptPath?: string | null): Promise<void> {
  if (receiptPath) {
    await supabase.storage.from(RECEIPT_BUCKET).remove([receiptPath]).catch(() => undefined);
  }
  const { error } = await supabase.from('finance_transactions').delete().eq('id', id);
  if (error) throw error;
}

// ---------- Savings Goals ----------
export async function getSavingsGoals(userId: string): Promise<FinanceSavingsGoal[]> {
  const { data, error } = await supabase
    .from('finance_savings_goals')
    .select('*')
    .eq('user_id', userId)
    .order('status', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as FinanceSavingsGoal[];
}

export async function getGoalContributions(
  userId: string,
  goalId?: string
): Promise<FinanceGoalContribution[]> {
  let query = supabase
    .from('finance_goal_contributions')
    .select('*')
    .eq('user_id', userId)
    .order('occurred_at', { ascending: false });
  if (goalId) query = query.eq('goal_id', goalId);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as FinanceGoalContribution[];
}

export async function createSavingsGoal(
  userId: string,
  input: Omit<FinanceSavingsGoal, 'id' | 'user_id' | 'created_at' | 'updated_at'>
): Promise<FinanceSavingsGoal> {
  const { data, error } = await supabase
    .from('finance_savings_goals')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw error;
  return data as FinanceSavingsGoal;
}

export async function updateSavingsGoal(
  id: string,
  updates: Partial<Omit<FinanceSavingsGoal, 'id' | 'user_id' | 'created_at'>>
): Promise<FinanceSavingsGoal> {
  const { data, error } = await supabase
    .from('finance_savings_goals')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as FinanceSavingsGoal;
}

export async function deleteSavingsGoal(id: string): Promise<void> {
  const { error } = await supabase.from('finance_savings_goals').delete().eq('id', id);
  if (error) throw error;
}

export async function recordGoalContribution(params: {
  userId: string;
  goal: FinanceSavingsGoal;
  amount: number;
  type: ContributionType;
  walletId?: string | null;
  recordWalletMutation?: boolean;
  notes?: string;
}): Promise<FinanceSavingsGoal> {
  const { userId, goal, amount, type, walletId, recordWalletMutation = false, notes } = params;
  const nowIso = new Date().toISOString();

  let txId: string | null = null;
  if (recordWalletMutation && walletId) {
    const tx = await createTransaction(userId, {
      type: type === 'deposit' ? 'expense' : 'income',
      amount,
      wallet_id: walletId,
      merchant: goal.title,
      notes:
        notes ||
        (type === 'deposit'
          ? `Alokasi ke Target Tabungan: ${goal.title}`
          : `Penarikan dari Target Tabungan: ${goal.title}`),
      occurred_at: nowIso,
    });
    txId = tx.id;
  }

  const { error: contribErr } = await supabase.from('finance_goal_contributions').insert({
    user_id: userId,
    goal_id: goal.id,
    wallet_id: walletId || null,
    transaction_id: txId,
    amount,
    type,
    notes: notes || null,
    occurred_at: nowIso,
  });
  if (contribErr) throw contribErr;

  const delta = type === 'deposit' ? amount : -amount;
  const nextAmount = Math.max(0, Number(goal.current_amount) + delta);
  const nextStatus = nextAmount >= goal.target_amount ? 'completed' : 'active';

  return updateSavingsGoal(goal.id, {
    current_amount: nextAmount,
    status: nextStatus,
  });
}

// ---------- Recurring Rules ----------
export async function getRecurringRules(userId: string): Promise<FinanceRecurringRule[]> {
  const { data, error } = await supabase
    .from('finance_recurring_rules')
    .select('*')
    .eq('user_id', userId)
    .order('is_active', { ascending: false })
    .order('next_due_date', { ascending: true });
  if (error) throw error;
  return (data || []) as FinanceRecurringRule[];
}

export async function createRecurringRule(
  userId: string,
  input: Omit<FinanceRecurringRule, 'id' | 'user_id' | 'created_at'>
): Promise<FinanceRecurringRule> {
  const { data, error } = await supabase
    .from('finance_recurring_rules')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw error;
  return data as FinanceRecurringRule;
}

export async function updateRecurringRule(
  id: string,
  updates: Partial<Omit<FinanceRecurringRule, 'id' | 'user_id' | 'created_at'>>
): Promise<FinanceRecurringRule> {
  const { data, error } = await supabase
    .from('finance_recurring_rules')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as FinanceRecurringRule;
}

export async function deleteRecurringRule(id: string): Promise<void> {
  const { error } = await supabase.from('finance_recurring_rules').delete().eq('id', id);
  if (error) throw error;
}

export function advanceDueDate(currentIsoDate: string, frequency: 'monthly' | 'weekly'): string {
  const d = new Date(`${currentIsoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  if (frequency === 'weekly') {
    d.setDate(d.getDate() + 7);
  } else {
    d.setMonth(d.getMonth() + 1);
  }
  return d.toISOString().slice(0, 10);
}

// ---------- Per-User Settings (PIN & Preferences) ----------
export async function getFinanceSettings(userId: string): Promise<FinanceSettings | null> {
  const { data, error } = await supabase
    .from('finance_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as FinanceSettings | null) || null;
}

export async function upsertFinanceSettings(
  userId: string,
  input: Omit<FinanceSettings, 'user_id' | 'updated_at'>
): Promise<FinanceSettings> {
  const { data, error } = await supabase
    .from('finance_settings')
    .upsert(
      {
        user_id: userId,
        ...input,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    .select()
    .single();
  if (error) throw error;
  return data as FinanceSettings;
}
