import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  Repeat,
  Send,
  Smartphone,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { useConfirm } from '@/components/common/ConfirmDialog';
import {
  advanceDueDate,
  createTransaction,
  deleteTransaction,
  updateRecurringRule,
} from '@/lib/finance-db';
import { formatCompactIDR, formatDateID, formatIDR, getMonthKey } from '@/lib/format';
import { buildMonthlyReport } from '@/lib/reports';
import { calculateGoalProgress } from '@/lib/savings';
import { getCategoryIcon } from '@/lib/category-icons';
import { SwipeableRow } from '@/components/common/SwipeableRow';
import type { FinanceTransaction, FinanceWallet, TransactionType } from '@/types/finance';
import { WalletFormModal } from '@/components/wallets/WalletFormModal';
import { MonthlyBudgetModal } from '@/components/reports/MonthlyBudgetModal';

interface HomePageProps {
  onOpenTxModal: (type?: TransactionType) => void;
  onEditTransaction: (tx: FinanceTransaction) => void;
}

const WALLET_TYPE_LABEL: Record<string, string> = {
  salary: 'Gaji',
  savings: 'Tabungan',
  bank: 'Bank',
  ewallet: 'E-Wallet',
  cash: 'Tunai',
};

function WalletIcon({ type }: { type: string }) {
  switch (type) {
    case 'savings':
      return <PiggyBank size={15} />;
    case 'bank':
    case 'salary':
      return <Landmark size={15} />;
    case 'ewallet':
      return <Smartphone size={15} />;
    default:
      return <Wallet size={15} />;
  }
}

export function HomePage({ onOpenTxModal, onEditTransaction }: HomePageProps) {
  const { hideBalance, toggleHideBalance, user, monthlyBudgetLimit } = useFinanceAuth();
  const confirm = useConfirm();
  const {
    walletsWithBalance,
    activeWallets,
    totalNetBalance,
    categories,
    transactions,
    goals,
    recurringRules,
    isLoading,
    invalidateAll,
  } = useFinanceData();

  const excludedWalletsCount = walletsWithBalance.length - activeWallets.length;

  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<FinanceWallet | null>(null);
  const [processingRuleId, setProcessingRuleId] = useState<string | null>(null);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);

  const monthKey = getMonthKey();
  const monthlyReport = useMemo(
    () => buildMonthlyReport(transactions, categories, monthKey),
    [transactions, categories, monthKey]
  );

  const totalGoalSaved = useMemo(
    () => goals.reduce((s, g) => s + (Number(g.current_amount) || 0), 0),
    [goals]
  );
  const activeGoals = useMemo(
    () => goals.filter((g) => g.status !== 'completed').slice(0, 2),
    [goals]
  );

  const dueRules = useMemo(() => {
    const limitDate = new Date();
    limitDate.setDate(limitDate.getDate() + 3);
    const limitStr = limitDate.toISOString().slice(0, 10);
    return recurringRules.filter((r) => r.is_active && r.next_due_date <= limitStr);
  }, [recurringRules]);

  const walletMap = useMemo(
    () => new Map(activeWallets.map((w) => [w.id, w.name])),
    [activeWallets]
  );
  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const categoryBudgetSum = useMemo(
    () =>
      categories
        .filter((c) => c.type === 'expense')
        .reduce((s, c) => s + (Number(c.monthly_budget) || 0), 0),
    [categories]
  );
  const effectiveBudget =
    monthlyBudgetLimit > 0 ? monthlyBudgetLimit : categoryBudgetSum;
  const budgetPct =
    effectiveBudget > 0
      ? Math.min(100, Math.round((monthlyReport.totalExpense / effectiveBudget) * 100))
      : 0;

  const handleRecordRecurring = async (ruleId: string) => {
    const rule = recurringRules.find((r) => r.id === ruleId);
    if (!rule || !user) return;
    setProcessingRuleId(ruleId);
    try {
      await createTransaction(user.id, {
        type: rule.type,
        amount: rule.amount,
        wallet_id: rule.wallet_id,
        category_id: rule.category_id || null,
        merchant: rule.title,
        notes: `Transaksi rutin (${rule.frequency === 'monthly' ? 'Bulanan' : 'Mingguan'})`,
        occurred_at: new Date().toISOString(),
      });
      await updateRecurringRule(rule.id, {
        next_due_date: advanceDueDate(rule.next_due_date, rule.frequency),
        last_recorded_at: new Date().toISOString(),
      });
      toast.success(`"${rule.title}" berhasil dicatat!`);
      void invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal mencatat transaksi rutin.');
    } finally {
      setProcessingRuleId(null);
    }
  };

  const handleQuickDeleteTx = async (tx: FinanceTransaction) => {
    const ok = await confirm({
      title: 'Hapus Transaksi?',
      description: 'Data transaksi ini akan dihapus secara permanen dari riwayat dan saldo.',
      highlight: `${tx.merchant || 'Transaksi'} • ${formatIDR(tx.amount)}`,
      confirmText: 'Ya, Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteTransaction(tx.id, tx.receipt_path);
      toast.success('Transaksi dihapus.');
      void invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menghapus transaksi.');
    }
  };

  const monthDelta = monthlyReport.totalIncome - monthlyReport.totalExpense;

  return (
    <div className="space-y-5">
      {/* 1. Upgraded Total Balance Hero Card with Batik Kawung & Mega Mendung Motif */}
      <section className="finora-blue-card rounded-[28px] p-5 text-white relative overflow-hidden">
        {/* Seamless Batik Kawung Vector Pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-70 mix-blend-overlay"
          style={{
            backgroundImage: "url('/assets/batik-card-pattern.svg')",
            backgroundSize: '150px 150px',
            backgroundRepeat: 'repeat',
          }}
        />

        {/* Stylized Mega Mendung Cloud Wave Motif in Bottom-Right */}
        <img
          src="/assets/batik-mega-mendung.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-1 right-0 w-52 h-auto opacity-85"
        />

        {/* Subtle decorative ambient blobs */}
        <div className="pointer-events-none absolute -bottom-10 -left-10 w-36 h-36 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute top-0 right-14 w-24 h-24 rounded-full bg-white/10 blur-xl" />

        <div className="relative z-10 space-y-4">
          {/* Top Row: Label + Hide Balance Toggle + Mini Virtual Card */}
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-white/85">
                  Total Net Balance
                </p>
                <button
                  type="button"
                  onClick={toggleHideBalance}
                  aria-label={hideBalance ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
                  title={hideBalance ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 hover:bg-white/30 border border-white/30 text-[10px] font-extrabold text-white backdrop-blur-sm transition-colors cursor-pointer"
                >
                  {hideBalance ? <EyeOff size={11} /> : <Eye size={11} />}
                  <span>{hideBalance ? 'Tampil' : 'Hide'}</span>
                </button>
              </div>

              <p className="text-[28px] font-extrabold tracking-tight font-mono tabular-nums leading-none pt-0.5 drop-shadow-sm">
                {isLoading ? '...' : formatIDR(totalNetBalance, hideBalance)}
              </p>

              <div className="pt-0.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/15 border border-white/15 text-[10.5px] text-white/90 font-semibold backdrop-blur-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                  {activeWallets.length} sumber dana aktif
                  {excludedWalletsCount > 0 ? ` • ${excludedWalletsCount} exclude` : ''}
                </span>
              </div>
            </div>

            {/* Sleek Mini Virtual Card with metallic chip & batik gloss */}
            <div className="shrink-0 w-[98px] h-[64px] rounded-2xl bg-gradient-to-br from-white/30 via-white/15 to-white/5 backdrop-blur-md border border-white/40 p-2.5 flex flex-col justify-between shadow-xl rotate-2 relative overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-50"
                style={{
                  backgroundImage: "url('/assets/batik-card-pattern.svg')",
                  backgroundSize: '64px 64px',
                }}
              />
              <div className="relative z-10 flex items-center justify-between">
                <div className="w-5 h-3.5 rounded-[4px] bg-gradient-to-br from-amber-200 via-amber-300 to-amber-500 border border-amber-100/60 shadow-inner" />
                <CreditCard size={12} className="text-white/95" />
              </div>
              <div className="relative z-10 flex items-end justify-between">
                <p className="text-[8.5px] font-mono font-bold tracking-widest text-white/95">
                  •••• 0505
                </p>
                <span className="text-[7px] font-extrabold uppercase tracking-wider text-white/80">
                  IDR
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Glass Cashflow Strip */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/20">
            <div className="rounded-2xl bg-white/15 backdrop-blur-md px-2.5 py-2 border border-white/20 shadow-inner">
              <p className="text-[9.5px] text-white/80 font-bold flex items-center gap-1">
                <TrendingUp size={10} className="text-emerald-300" /> Masuk
              </p>
              <p className="text-[11.5px] font-extrabold font-mono tabular-nums mt-0.5 truncate">
                {formatCompactIDR(monthlyReport.totalIncome, hideBalance)}
              </p>
            </div>

            <div className="rounded-2xl bg-white/15 backdrop-blur-md px-2.5 py-2 border border-white/20 shadow-inner">
              <p className="text-[9.5px] text-white/80 font-bold flex items-center gap-1">
                <TrendingDown size={10} className="text-rose-300" /> Keluar
              </p>
              <p className="text-[11.5px] font-extrabold font-mono tabular-nums mt-0.5 truncate">
                {formatCompactIDR(monthlyReport.totalExpense, hideBalance)}
              </p>
            </div>

            <div className="rounded-2xl bg-white/15 backdrop-blur-md px-2.5 py-2 border border-white/20 shadow-inner">
              <p className="text-[9.5px] text-white/80 font-bold">
                {monthDelta >= 0 ? '▲ Surplus' : '▼ Defisit'}
              </p>
              <p className="text-[11.5px] font-extrabold font-mono tabular-nums mt-0.5 truncate">
                {formatCompactIDR(Math.abs(monthDelta), hideBalance)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 4 Elevated Action Tiles */}
      <section className="grid grid-cols-4 gap-2.5 text-center">
        <button
          type="button"
          onClick={() => onOpenTxModal('expense')}
          className="finora-card rounded-[22px] py-3 px-1.5 flex flex-col items-center gap-1.5 hover:border-sky-300 active:scale-95 transition-all group cursor-pointer"
        >
          <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200/70 text-sky-600 group-hover:scale-105 flex items-center justify-center transition-transform">
            <Camera size={19} />
          </div>
          <span className="text-[11px] font-extrabold text-slate-700">
            Struk AI
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenTxModal('income')}
          className="finora-card rounded-[22px] py-3 px-1.5 flex flex-col items-center gap-1.5 hover:border-emerald-300 active:scale-95 transition-all group cursor-pointer"
        >
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 group-hover:scale-105 flex items-center justify-center transition-transform">
            <TrendingUp size={19} />
          </div>
          <span className="text-[11px] font-extrabold text-slate-700">
            Masuk
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenTxModal('transfer')}
          className="finora-card rounded-[22px] py-3 px-1.5 flex flex-col items-center gap-1.5 hover:border-sky-300 active:scale-95 transition-all group cursor-pointer"
        >
          <div className="w-11 h-11 rounded-2xl finora-cta-btn text-white group-hover:scale-105 flex items-center justify-center transition-transform">
            <Send size={17} />
          </div>
          <span className="text-[11px] font-extrabold text-slate-700">
            Transfer
          </span>
        </button>

        <Link
          to="/goals"
          className="finora-card rounded-[22px] py-3 px-1.5 flex flex-col items-center gap-1.5 hover:border-amber-300 active:scale-95 transition-all group"
        >
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200/70 text-amber-600 group-hover:scale-105 flex items-center justify-center transition-transform">
            <Target size={19} />
          </div>
          <span className="text-[11px] font-extrabold text-slate-700">
            Goals
          </span>
        </Link>
      </section>

      {/* 3. Quick Overview 2x2 Grid */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-sm font-extrabold text-slate-900">
            Quick Overview
          </h2>
          <Link
            to="/reports"
            className="text-[11px] font-extrabold text-sky-700 bg-sky-50 border border-sky-200/70 px-2.5 py-0.5 rounded-full hover:bg-sky-100 transition-colors"
          >
            Bulan Ini →
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="finora-card rounded-[22px] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <TrendingUp size={13} />
                </span>
                Income
              </span>
              {monthlyReport.incomeDeltaPct !== null && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-[9.5px] font-extrabold text-emerald-700 shrink-0">
                  {monthlyReport.incomeDeltaPct >= 0 ? `+${monthlyReport.incomeDeltaPct}%` : `${monthlyReport.incomeDeltaPct}%`}
                </span>
              )}
            </div>
            <p className="text-[15px] font-extrabold font-mono tabular-nums text-slate-900 truncate">
              {formatCompactIDR(monthlyReport.totalIncome, hideBalance)}
            </p>
          </div>

          <div className="finora-card rounded-[22px] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                <span className="w-6 h-6 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                  <TrendingDown size={13} />
                </span>
                Expenses
              </span>
              {monthlyReport.expenseDeltaPct !== null && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-50 text-[9.5px] font-extrabold text-rose-600 shrink-0">
                  {monthlyReport.expenseDeltaPct >= 0 ? `+${monthlyReport.expenseDeltaPct}%` : `${monthlyReport.expenseDeltaPct}%`}
                </span>
              )}
            </div>
            <p className="text-[15px] font-extrabold font-mono tabular-nums text-slate-900 truncate">
              {formatCompactIDR(monthlyReport.totalExpense, hideBalance)}
            </p>
          </div>

          <div className="finora-card rounded-[22px] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                <span className="w-6 h-6 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Receipt size={13} />
                </span>
                Transaksi
              </span>
              <span className="px-1.5 py-0.5 rounded-full bg-sky-50 text-[9.5px] font-extrabold text-sky-700">
                Aktif
              </span>
            </div>
            <p className="text-[15px] font-extrabold font-mono tabular-nums text-slate-900">
              {monthlyReport.txCount} <span className="text-[11px] font-sans font-bold text-slate-400">item</span>
            </p>
          </div>

          <div className="finora-card rounded-[22px] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                <span className="w-6 h-6 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <PiggyBank size={13} />
                </span>
                Savings
              </span>
              <span className="px-1.5 py-0.5 rounded-full bg-amber-50 text-[9.5px] font-extrabold text-amber-700">
                {goals.length} Target
              </span>
            </div>
            <p className="text-[15px] font-extrabold font-mono tabular-nums text-slate-900 truncate">
              {formatCompactIDR(totalGoalSaved, hideBalance)}
            </p>
          </div>
        </div>
      </section>

      {/* Recurring Due Reminders */}
      {dueRules.length > 0 && (
        <section className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800">
            <Repeat size={14} />
            <span>Jadwal Rutin Jatuh Tempo ({dueRules.length})</span>
          </div>
          {dueRules.map((rule) => (
            <div
              key={rule.id}
              className="flex items-center justify-between gap-2 bg-white rounded-xl p-2.5 border border-amber-200/70"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{rule.title}</p>
                <p className="text-[11px] text-slate-500">
                  {formatIDR(rule.amount, hideBalance)} • {formatDateID(rule.next_due_date)}
                </p>
              </div>
              <button
                type="button"
                disabled={processingRuleId === rule.id}
                onClick={() => handleRecordRecurring(rule.id)}
                className="shrink-0 h-8 px-3 rounded-lg bg-sky-600 text-white text-[11px] font-bold flex items-center gap-1"
              >
                <CheckCircle2 size={13} /> Catat
              </button>
            </div>
          ))}
        </section>
      )}

      {/* 4. Sumber Dana (Accounts) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-slate-900">
            Sumber Dana
          </h2>
          <div className="flex items-center gap-3">
            <Link to="/settings/wallets" className="text-xs font-bold text-slate-500 hover:text-sky-600">
              Atur
            </Link>
            <button
              type="button"
              onClick={() => {
                setEditingWallet(null);
                setWalletModalOpen(true);
              }}
              className="text-xs font-bold text-sky-600 inline-flex items-center gap-1"
            >
              <Plus size={14} /> Tambah
            </button>
          </div>
        </div>

        {walletsWithBalance.length === 0 ? (
          <div className="finora-card rounded-2xl p-4 flex flex-col items-center text-center space-y-2.5">
            <img
              src="/assets/empty-wallet.svg"
              alt="Dompet Kosong"
              className="w-28 h-22 object-contain"
            />
            <p className="text-xs text-slate-500">
              Belum ada sumber dana. Buat akun <strong>Gaji</strong> atau <strong>Tabungan</strong>!
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingWallet(null);
                setWalletModalOpen(true);
              }}
              className="h-9 px-4 rounded-full bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus size={14} /> Tambah Sumber Dana
            </button>
          </div>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {walletsWithBalance.map((w) => {
              const isExcluded = Boolean(w.is_archived);
              const accentColor = w.color || '#0284c7';
              return (
                <div
                  key={w.id}
                  onClick={() => {
                    setEditingWallet(w);
                    setWalletModalOpen(true);
                  }}
                  className={`finora-card relative overflow-hidden min-w-[168px] rounded-[22px] p-3.5 hover:border-sky-400 active:scale-[0.99] transition-all cursor-pointer shrink-0 space-y-2.5 ${
                    isExcluded ? 'border-dashed border-amber-300/90 bg-amber-50/30' : ''
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1"
                    style={{
                      backgroundColor: accentColor,
                      opacity: isExcluded ? 0.5 : 0.9,
                    }}
                  />
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm"
                      style={{
                        backgroundColor: accentColor,
                        opacity: isExcluded ? 0.72 : 1,
                      }}
                    >
                      <WalletIcon type={w.wallet_type} />
                    </div>
                    <div className="flex items-center gap-1">
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                          isExcluded
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-50 text-sky-700 border border-sky-200/60'
                        }`}
                      >
                        {isExcluded
                          ? 'Exclude'
                          : WALLET_TYPE_LABEL[w.wallet_type] || w.wallet_type}
                      </span>
                      <Pencil size={11} className="text-slate-400" />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500 truncate">
                      {w.name}
                    </p>
                    <p className="text-sm font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
                      {formatIDR(w.current_balance, hideBalance)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4b. Upgraded Monthly Budget Card */}
      <section className="finora-card rounded-[24px] p-4 space-y-3 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 w-28 h-28 rounded-full bg-sky-100/70 blur-2xl"
        />

        <div className="relative z-10 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200/70 flex items-center justify-center shrink-0">
              <img
                src="/assets/money-tip.svg"
                alt="Budget Bulanan"
                className="w-9 h-9 object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold text-slate-900">
                  Monthly Budget
                </span>
                {effectiveBudget > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold shrink-0 ${
                      monthlyReport.totalExpense > effectiveBudget
                        ? 'bg-rose-50 text-rose-600 border border-rose-200'
                        : budgetPct >= 80
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}
                  >
                    {monthlyReport.totalExpense > effectiveBudget
                      ? 'Over'
                      : budgetPct >= 80
                        ? 'Waspada'
                        : 'Aman'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                {effectiveBudget > 0
                  ? `${budgetPct}% dari limit bulan ini`
                  : 'Atur batas pengeluaran bulananmu'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            className="h-8 px-3.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm shrink-0 transition-colors"
          >
            <Pencil size={11} />
            {effectiveBudget > 0 ? 'Edit' : 'Atur'}
          </button>
        </div>

        {effectiveBudget > 0 ? (
          <div className="relative z-10 space-y-2.5">
            <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  monthlyReport.totalExpense > effectiveBudget
                    ? 'bg-rose-500'
                    : budgetPct >= 80
                      ? 'bg-amber-500'
                      : 'bg-sky-600'
                }`}
                style={{ width: `${Math.min(100, budgetPct)}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="finora-soft-box rounded-xl px-2.5 py-2">
                <p className="text-[9.5px] font-semibold text-slate-400">Terpakai</p>
                <p className="font-mono tabular-nums font-extrabold text-slate-900 mt-0.5 truncate">
                  {formatCompactIDR(monthlyReport.totalExpense, hideBalance)}
                </p>
              </div>
              <div className="finora-soft-box rounded-xl px-2.5 py-2">
                <p className="text-[9.5px] font-semibold text-slate-400">Limit</p>
                <p className="font-mono tabular-nums font-extrabold text-sky-700 mt-0.5 truncate">
                  {formatCompactIDR(effectiveBudget, hideBalance)}
                </p>
              </div>
              <div className="finora-soft-box rounded-xl px-2.5 py-2">
                <p className="text-[9.5px] font-semibold text-slate-400">
                  {monthlyReport.totalExpense > effectiveBudget ? 'Lebih' : 'Sisa'}
                </p>
                <p
                  className={`font-mono tabular-nums font-extrabold mt-0.5 truncate ${
                    monthlyReport.totalExpense > effectiveBudget
                      ? 'text-rose-600'
                      : 'text-emerald-600'
                  }`}
                >
                  {formatCompactIDR(
                    Math.abs(effectiveBudget - monthlyReport.totalExpense),
                    hideBalance
                  )}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative z-10 rounded-xl bg-sky-50/70 border border-dashed border-sky-200 px-3 py-2 text-[11px] text-sky-800 flex items-center justify-between gap-2">
            <span>Belum ada limit budget aktif bulan ini.</span>
            <button
              type="button"
              onClick={() => setBudgetModalOpen(true)}
              className="font-extrabold text-sky-700 hover:underline shrink-0"
            >
              Pasang →
            </button>
          </div>
        )}
      </section>

      {/* 5. Active Goals Mini Preview */}
      {activeGoals.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">
              Target Tabungan
            </h2>
            <Link to="/goals" className="text-xs font-bold text-sky-600">
              See All →
            </Link>
          </div>
          <div className="space-y-2">
            {activeGoals.map((goal) => {
              const m = calculateGoalProgress(goal);
              return (
                <Link
                  key={goal.id}
                  to="/goals"
                  className="finora-card block rounded-2xl p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-slate-900 truncate">
                      {goal.title}
                    </span>
                    <span className="font-bold tabular-nums text-sky-600">{m.progressPct}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-600"
                      style={{ width: `${m.progressPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span className="font-mono tabular-nums">{formatCompactIDR(goal.current_amount, hideBalance)}</span>
                    <span className="font-semibold font-mono tabular-nums text-amber-600">
                      Kurang {formatIDR(m.shortageAmount, hideBalance)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 6. Recent Transactions (Swipe Kanan = Edit, Swipe Kiri = Hapus) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Recent Transactions
            </h2>
            <p className="text-[10.5px] text-slate-400">Geser kiri/kanan pada item untuk aksi cepat</p>
          </div>
          <Link to="/transactions" className="text-xs font-bold text-sky-600">
            See All →
          </Link>
        </div>

        <div className="space-y-2">
          {transactions.length === 0 ? (
            <div className="finora-card rounded-2xl p-5 flex flex-col items-center text-center space-y-2">
              <img
                src="/assets/receipt-scan.svg"
                alt="Catat Transaksi"
                className="w-32 h-24 object-contain"
              />
              <p className="text-xs text-slate-500">
                Belum ada transaksi. Tap tombol <strong>+</strong> di bawah atau foto struk belanja!
              </p>
            </div>
          ) : (
            transactions.slice(0, 5).map((tx) => {
              const cat = tx.category_id ? catMap.get(tx.category_id) : undefined;
              const CatIcon =
                tx.type === 'transfer' ? ArrowLeftRight : getCategoryIcon(cat?.icon);
              const iconBg =
                tx.type === 'transfer'
                  ? '#0284c7'
                  : cat?.color || (tx.type === 'income' ? '#059669' : '#e11d48');

              const title =
                tx.merchant ||
                cat?.name ||
                (tx.type === 'transfer' ? 'Transfer Saldo' : 'Transaksi');
              const sub =
                tx.type === 'transfer'
                  ? `${walletMap.get(tx.wallet_id) || '-'} → ${
                      walletMap.get(tx.destination_wallet_id || '') || '-'
                    }`
                  : `${cat?.name || walletMap.get(tx.wallet_id) || 'Umum'} • ${formatDateID(
                      tx.occurred_at
                    )}`;

              return (
                <SwipeableRow
                  key={tx.id}
                  leftActions={[
                    {
                      label: 'Edit',
                      icon: <Pencil size={14} />,
                      tone: 'primary',
                      onTrigger: () => onEditTransaction(tx),
                    },
                  ]}
                  rightActions={[
                    {
                      label: 'Hapus',
                      icon: <Trash2 size={14} />,
                      tone: 'danger',
                      onTrigger: () => void handleQuickDeleteTx(tx),
                    },
                  ]}
                >
                  <Link
                    to="/transactions"
                    className="finora-card flex items-center justify-between gap-3 p-3.5 rounded-[22px] hover:border-sky-300 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-2xl border border-black/5 flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${iconBg}16`,
                          color: iconBg,
                        }}
                      >
                        <CatIcon size={17} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {title}
                          </p>
                          {tx.receipt_path && (
                            <Receipt size={11} className="text-sky-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{sub}</p>
                      </div>
                    </div>
                    <p
                      className={`text-xs font-extrabold font-mono tabular-nums shrink-0 ${
                        tx.type === 'income'
                          ? 'text-emerald-600'
                          : tx.type === 'transfer'
                            ? 'text-sky-600'
                            : 'text-slate-900'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                      {formatIDR(tx.amount, hideBalance)}
                    </p>
                  </Link>
                </SwipeableRow>
              );
            })
          )}
        </div>
      </section>

      <WalletFormModal
        open={walletModalOpen}
        wallet={editingWallet}
        onClose={() => setWalletModalOpen(false)}
        onSaved={invalidateAll}
      />

      <MonthlyBudgetModal
        open={budgetModalOpen}
        currentSpent={monthlyReport.totalExpense}
        categoryBudgetSum={categoryBudgetSum}
        onClose={() => setBudgetModalOpen(false)}
      />
    </div>
  );
}
