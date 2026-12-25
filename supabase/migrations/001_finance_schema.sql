-- ============================================================================
-- Rakha Finance PWA — Multi-User Database Schema & RLS Policies (Supabase)
-- Digunakan bersama instance Supabase Portofolio (mrakha.my.id)
-- Setiap user memiliki data terisolasi (Profil, Sumber Dana, Kategori,
-- Transaksi, Foto Struk, Target Tabungan, Pengaturan PIN, dan Report Bulanan).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profil Pengguna (Auto-dibuat/diupdate saat user login)
CREATE TABLE IF NOT EXISTS public.finance_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT 'Pengguna',
  email TEXT,
  avatar_color TEXT NOT NULL DEFAULT '#0284c7',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Sumber Dana (Wallets / Accounts per User)
CREATE TABLE IF NOT EXISTS public.finance_wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  wallet_type TEXT NOT NULL DEFAULT 'bank'
    CHECK (wallet_type IN ('salary', 'savings', 'bank', 'ewallet', 'cash')),
  initial_balance BIGINT NOT NULL DEFAULT 0,
  color TEXT NOT NULL DEFAULT '#0284c7',
  icon TEXT NOT NULL DEFAULT 'wallet',
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_wallets_user ON public.finance_wallets(user_id, sort_order);

-- 3. Kategori Pemasukan / Pengeluaran & Budget Bulanan (per User)
CREATE TABLE IF NOT EXISTS public.finance_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  icon TEXT NOT NULL DEFAULT 'tag',
  color TEXT NOT NULL DEFAULT '#0ea5e9',
  monthly_budget BIGINT NOT NULL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_categories_user ON public.finance_categories(user_id, type);

-- 4. Transaksi Keuangan (Manual, Transfer Antar Sumber Dana, & Foto Struk)
CREATE TABLE IF NOT EXISTS public.finance_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
  amount BIGINT NOT NULL CHECK (amount > 0),
  wallet_id UUID NOT NULL REFERENCES public.finance_wallets(id) ON DELETE CASCADE,
  destination_wallet_id UUID REFERENCES public.finance_wallets(id) ON DELETE SET NULL,
  category_id UUID REFERENCES public.finance_categories(id) ON DELETE SET NULL,
  merchant TEXT,
  notes TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  receipt_path TEXT,
  receipt_url TEXT,
  ocr_raw JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_tx_user_occurred
  ON public.finance_transactions(user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_finance_tx_wallet ON public.finance_transactions(wallet_id);

-- 5. Target Tabungan (Savings Goals per User)
CREATE TABLE IF NOT EXISTS public.finance_savings_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_amount BIGINT NOT NULL CHECK (target_amount > 0),
  current_amount BIGINT NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  target_date DATE,
  wallet_id UUID REFERENCES public.finance_wallets(id) ON DELETE SET NULL,
  color TEXT NOT NULL DEFAULT '#0284c7',
  icon TEXT NOT NULL DEFAULT 'target',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_goals_user ON public.finance_savings_goals(user_id, status);

-- 6. Riwayat Setoran / Penarikan Target Tabungan (per User)
CREATE TABLE IF NOT EXISTS public.finance_goal_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id UUID NOT NULL REFERENCES public.finance_savings_goals(id) ON DELETE CASCADE,
  wallet_id UUID REFERENCES public.finance_wallets(id) ON DELETE SET NULL,
  transaction_id UUID REFERENCES public.finance_transactions(id) ON DELETE SET NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  type TEXT NOT NULL DEFAULT 'deposit' CHECK (type IN ('deposit', 'withdraw')),
  notes TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_contrib_user_goal
  ON public.finance_goal_contributions(user_id, goal_id, occurred_at DESC);

-- 7. Aturan Pemasukan / Tagihan Rutin (per User)
CREATE TABLE IF NOT EXISTS public.finance_recurring_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  amount BIGINT NOT NULL CHECK (amount > 0),
  wallet_id UUID NOT NULL REFERENCES public.finance_wallets(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.finance_categories(id) ON DELETE SET NULL,
  frequency TEXT NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('monthly', 'weekly')),
  day_of_month INTEGER NOT NULL DEFAULT 1 CHECK (day_of_month BETWEEN 1 AND 31),
  next_due_date DATE NOT NULL,
  last_recorded_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_finance_recurring_user ON public.finance_recurring_rules(user_id, next_due_date);

-- 8. Pengaturan Keamanan & PIN per User (Setiap user punya PIN sendiri)
CREATE TABLE IF NOT EXISTS public.finance_settings (
  user_id UUID PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  pin_hash TEXT NOT NULL,
  pin_salt TEXT NOT NULL,
  auto_lock_minutes INTEGER NOT NULL DEFAULT 5,
  currency TEXT NOT NULL DEFAULT 'IDR',
  theme TEXT NOT NULL DEFAULT 'blue' CHECK (theme IN ('blue', 'green', 'black', 'pink', 'light', 'dark', 'system')),
  monthly_budget_limit BIGINT NOT NULL DEFAULT 0,
  hide_balance_default BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- View Laporan Bulanan per User (Aman untuk Admin Portofolio & App Finance)
-- Mengembalikan ringkasan milik user yang sedang login (auth.uid()).
-- ============================================================================
CREATE OR REPLACE VIEW public.finance_monthly_summary
WITH (security_invoker = true) AS
SELECT
  user_id,
  TO_CHAR(DATE_TRUNC('month', occurred_at AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM') AS month_key,
  COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0)::BIGINT AS total_income,
  COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)::BIGINT AS total_expense,
  (
    COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) -
    COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)
  )::BIGINT AS net_cashflow,
  COUNT(*)::INTEGER AS transaction_count
FROM public.finance_transactions
WHERE user_id = auth.uid()
GROUP BY 1, 2
ORDER BY 2 DESC;

-- ============================================================================
-- Row Level Security (STRICT PER-USER: auth.uid() = user_id / id)
-- ============================================================================
ALTER TABLE public.finance_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_goal_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_recurring_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "User own profile" ON public.finance_profiles;
CREATE POLICY "User own profile"
  ON public.finance_profiles FOR ALL TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'finance_wallets',
    'finance_categories',
    'finance_transactions',
    'finance_savings_goals',
    'finance_goal_contributions',
    'finance_recurring_rules',
    'finance_settings'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "User own rows %I" ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "User own rows %I" ON public.%I FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- Storage Bucket Privat Foto Struk (Terisolasi Folder per User ID)
-- Path file: <user_id>/<YYYY-MM>/<filename>
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('finance-receipts', 'finance-receipts', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "User manage own finance receipts" ON storage.objects;
CREATE POLICY "User manage own finance receipts"
  ON storage.objects FOR ALL TO authenticated
  USING (
    bucket_id = 'finance-receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'finance-receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- Auto-create Profil Finance saat User dibuat di Supabase Auth
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_finance_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  derived_name TEXT;
BEGIN
  derived_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(SPLIT_PART(COALESCE(NEW.email, ''), '@', 1), ''),
    'Pengguna'
  );

  INSERT INTO public.finance_profiles (id, full_name, email, avatar_color)
  VALUES (NEW.id, derived_name, NEW.email, '#0284c7')
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_finance ON auth.users;
CREATE TRIGGER on_auth_user_created_finance
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_finance_user();
