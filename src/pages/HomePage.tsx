import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  Camera,
  CheckCircle2,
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
import { resolveProfileAvatar } from '@/lib/avatars';
import {
  formatCompactIDR,
  formatDateID,
  formatIDR,
  getMonthKey,
  getTimeGreetingID,
} from '@/lib/format';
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
      return <PiggyBank size={16} />;
    case 'bank':
    case 'salary':
      return <Landmark size={16} />;
    case 'ewallet':
      return <Smartphone size={16} />;
    default:
      return <Wallet size={16} />;
  }
}

export function HomePage({ onOpenTxModal, onEditTransaction }: HomePageProps) {
  const { hideBalance, toggleHideBalance, user, profile, monthlyBudgetLimit } =
    useFinanceAuth();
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

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Teman';
  const shortName = displayName.split(' ')[0];
  const mascot = resolveProfileAvatar(profile?.avatar_color);
  const [timeGreeting, setTimeGreeting] = useState(() => getTimeGreetingID());

  useEffect(() => {
    const syncGreeting = () => {
      const next = getTimeGreetingID();
      setTimeGreeting((prev) => (prev === next ? prev : next));
    };
    syncGreeting();

    const now = new Date();
    const msUntilNextHour =
      (60 - now.getMinutes()) * 60_000 - now.getSeconds() * 1000 - now.getMilliseconds() + 50;
    const timerId = window.setTimeout(syncGreeting, Math.max(250, msUntilNextHour));

    window.addEventListener('focus', syncGreeting);
    document.addEventListener('visibilitychange', syncGreeting);
    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('focus', syncGreeting);
      document.removeEventListener('visibilitychange', syncGreeting);
    };
  }, [timeGreeting]);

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
    () => new Map(walletsWithBalance.map((w) => [w.id, w.name])),
    [walletsWithBalance]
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
  const filledSegments =
    effectiveBudget > 0
      ? Math.min(5, Math.max(monthlyReport.totalExpense > 0 ? 1 : 0, Math.round((budgetPct / 100) * 5)))
      : 0;

  const daysElapsed = Math.max(1, new Date().getDate());
  const dailyAvgExpense = Math.round(monthlyReport.totalExpense / daysElapsed);
  const monthDelta = monthlyReport.totalIncome - monthlyReport.totalExpense;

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

  return (
    <div className="space-y-4">
      {/* 1. Soft-Gradient Sky Hero Greeting + Net Balance + Cute 3D Mascot Companion */}
      <section className="pt-1 pb-1 text-white">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <h1 className="font-display text-[23px] font-extrabold tracking-tight text-white leading-tight truncate">
                {timeGreeting}, {shortName}
              </h1>
              <p className="text-xs font-medium text-white/85">
                Siap kelola keuangan hari ini?
              </p>
            </div>

            {/* Balance + Eye Toggle */}
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/75">
                  Total Saldo
                </span>
                <button
                  type="button"
                  onClick={toggleHideBalance}
                  aria-label={hideBalance ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
                  title={hideBalance ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 hover:bg-white/30 border border-white/35 text-[10px] font-extrabold text-white backdrop-blur-md transition-colors cursor-pointer"
                >
                  {hideBalance ? <EyeOff size={11} /> : <Eye size={11} />}
                  <span>{hideBalance ? 'Tampil' : 'Hide'}</span>
                </button>
              </div>

              <p className="text-[28px] sm:text-[31px] font-bold font-mono tabular-nums leading-none tracking-tight text-white drop-shadow-sm">
                {isLoading ? '...' : formatIDR(totalNetBalance, hideBalance)}
              </p>

              {/* Compact Pills: Surplus/Deficit + Concise "2 Aktif · 1 Excl" */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold backdrop-blur-md border ${
                    monthDelta >= 0
                      ? 'bg-emerald-400/25 border-emerald-200/40 text-white'
                      : 'bg-rose-400/25 border-rose-200/40 text-white'
                  }`}
                >
                  {monthDelta >= 0 ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                  <span className="font-mono tabular-nums">
                    {monthDelta >= 0 ? '+' : '-'}
                    {formatCompactIDR(Math.abs(monthDelta), hideBalance)}
                  </span>
                </span>

                <Link
                  to="/settings/wallets"
                  title={
                    excludedWalletsCount > 0
                      ? `${activeWallets.length} sumber dana aktif, ${excludedWalletsCount} dikecualikan`
                      : `${activeWallets.length} sumber dana aktif`
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 hover:bg-white/30 border border-white/30 text-[10px] text-white font-bold backdrop-blur-md transition-colors whitespace-nowrap"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                  <Wallet size={10} className="text-white/85" />
                  <span className="font-mono tabular-nums">
                    {activeWallets.length} Aktif
                    {excludedWalletsCount > 0 ? ` · ${excludedWalletsCount} Excl` : ''}
                  </span>
                </Link>
              </div>
            </div>
          </div>

          {/* 3D Mascot Buddy Peeking Above Cards (matches reference Image 1 Middle) */}
          <Link
            to="/settings/profile"
            title={`Ganti Maskot (${mascot.label})`}
            className="shrink-0 group relative"
          >
            <div className="w-[82px] h-[82px] rounded-[28px] overflow-hidden border-[3px] border-white/90 bg-white shadow-[0_18px_36px_-10px_rgba(15,23,42,0.28)] rotate-2 group-hover:rotate-0 group-hover:scale-105 transition-all">
              <img
                src={mascot.src}
                alt={mascot.label}
                className="w-full h-full object-cover"
              />
            </div>
          </Link>
        </div>
      </section>

      {/* 2. Three Crisp Floating White Vertical Pill-Metric Cards (matches reference Image 1 Middle) */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="finora-card rounded-[26px] py-3.5 px-2.5 flex flex-col items-center text-center space-y-1.5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-500 flex items-center justify-center">
            <TrendingUp size={19} strokeWidth={2.3} />
          </div>
          <p className="text-[11px] font-bold text-slate-500">Masuk</p>
          <p className="text-[14.5px] font-bold font-mono tabular-nums text-slate-900 truncate w-full">
            {formatCompactIDR(monthlyReport.totalIncome, hideBalance)}
          </p>
          <span className="text-[10px] font-semibold text-slate-400">
            {monthlyReport.incomeDeltaPct !== null
              ? `${monthlyReport.incomeDeltaPct >= 0 ? '+' : ''}${monthlyReport.incomeDeltaPct}% bln`
              : 'Bulan ini'}
          </span>
        </div>

        <div className="finora-card rounded-[26px] py-3.5 px-2.5 flex flex-col items-center text-center space-y-1.5">
          <div className="w-10 h-10 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center">
            <TrendingDown size={19} strokeWidth={2.3} />
          </div>
          <p className="text-[11px] font-bold text-slate-500">Keluar</p>
          <p className="text-[14.5px] font-bold font-mono tabular-nums text-slate-900 truncate w-full">
            {formatCompactIDR(monthlyReport.totalExpense, hideBalance)}
          </p>
          <span className="text-[10px] font-semibold text-slate-400 truncate w-full">
            {formatCompactIDR(dailyAvgExpense, hideBalance)}/hari
          </span>
        </div>

        <div className="finora-card rounded-[26px] py-3.5 px-2.5 flex flex-col items-center text-center space-y-1.5">
          <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <PiggyBank size={19} strokeWidth={2.3} />
          </div>
          <p className="text-[11px] font-bold text-slate-500">Rasio Save</p>
          <p className="text-[14.5px] font-bold font-mono tabular-nums text-slate-900">
            {monthlyReport.savingsRatePct}%
          </p>
          <span className="text-[10px] font-semibold text-slate-400">
            {goals.length} Target
          </span>
        </div>
      </section>

      {/* 3. Vibrant 3D Mascot Progress Banner Card (matches "Today's progress" Bear on Clouds card) */}
      <section
        onClick={() => setBudgetModalOpen(true)}
        className="finora-blue-card rounded-[28px] p-4 text-white flex items-center gap-3.5 cursor-pointer active:scale-[0.99] transition-transform"
      >
        <div className="relative shrink-0">
          <div className="w-[70px] h-[70px] rounded-[24px] overflow-hidden border-2 border-white/85 bg-white shadow-lg">
            <img
              src="/assets/avatars/bubu.jpg"
              alt="Budget Progress Mascot"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-[13.5px] font-bold text-white truncate">
              Monthly Budget
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold font-mono text-white/95 shrink-0">
              {effectiveBudget > 0 ? `${budgetPct}%` : 'Atur'}
              <Pencil size={10} className="opacity-80" />
            </span>
          </div>

          {/* 5 Segmented Capsule Progress Pills (exact visual motif of Image 1) */}
          <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((seg) => {
              const active = seg < filledSegments;
              const isOver =
                effectiveBudget > 0 && monthlyReport.totalExpense > effectiveBudget;
              return (
                <span
                  key={seg}
                  className={`h-2.5 rounded-full transition-all ${
                    active
                      ? isOver
                        ? 'bg-rose-300'
                        : 'bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,0.55)]'
                      : 'bg-white/25'
                  }`}
                />
              );
            })}
          </div>

          {/* Two Soft Translucent Bottom Status Chips */}
          <div className="flex items-center gap-1.5 text-[10px] font-bold">
            <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm truncate">
              {effectiveBudget > 0
                ? monthlyReport.totalExpense > effectiveBudget
                  ? `Over ${formatCompactIDR(monthlyReport.totalExpense - effectiveBudget, hideBalance)}`
                  : `Sisa ${formatCompactIDR(effectiveBudget - monthlyReport.totalExpense, hideBalance)}`
                : 'Belum ada limit'}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm truncate">
              {effectiveBudget > 0
                ? `Limit: ${formatCompactIDR(effectiveBudget, hideBalance)}`
                : 'Ketuk untuk atur'}
            </span>
          </div>
        </div>
      </section>

      {/* 4. Soft Rounded Quick-Action Pills (Struk AI, Masuk, Transfer, Goals) */}
      <section className="grid grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => onOpenTxModal('expense')}
          className="finora-card rounded-[22px] py-2.5 px-1.5 flex flex-col items-center gap-1.5 hover:border-sky-300 active:scale-95 transition-all cursor-pointer"
        >
          <span className="w-9 h-9 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center">
            <Camera size={16} strokeWidth={2.2} />
          </span>
          <span className="text-[11px] font-extrabold text-slate-700">Struk AI</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenTxModal('income')}
          className="finora-card rounded-[22px] py-2.5 px-1.5 flex flex-col items-center gap-1.5 hover:border-emerald-300 active:scale-95 transition-all cursor-pointer"
        >
          <span className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <TrendingUp size={16} strokeWidth={2.2} />
          </span>
          <span className="text-[11px] font-extrabold text-slate-700">Masuk</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenTxModal('transfer')}
          className="finora-card rounded-[22px] py-2.5 px-1.5 flex flex-col items-center gap-1.5 hover:border-indigo-300 active:scale-95 transition-all cursor-pointer"
        >
          <span className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Send size={15} strokeWidth={2.2} />
          </span>
          <span className="text-[11px] font-extrabold text-slate-700">Transfer</span>
        </button>

        <Link
          to="/goals"
          className="finora-card rounded-[22px] py-2.5 px-1.5 flex flex-col items-center gap-1.5 hover:border-amber-300 active:scale-95 transition-all"
        >
          <span className="w-9 h-9 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
            <Target size={16} strokeWidth={2.2} />
          </span>
          <span className="text-[11px] font-extrabold text-slate-700">Goals</span>
        </Link>
      </section>

      {/* 5. Recurring Due Reminders */}
      {dueRules.length > 0 && (
        <section className="finora-card rounded-[24px] bg-amber-50/70 border-amber-200/80 p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
            <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Repeat size={13} />
            </span>
            <span>Jadwal Rutin Jatuh Tempo ({dueRules.length})</span>
          </div>
          {dueRules.map((rule) => (
            <div
              key={rule.id}
              className="flex items-center justify-between gap-2 bg-white rounded-2xl p-3 border border-amber-200/60"
            >
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900 truncate">{rule.title}</p>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                  {formatIDR(rule.amount, hideBalance)} &bull; {formatDateID(rule.next_due_date)}
                </p>
              </div>
              <button
                type="button"
                disabled={processingRuleId === rule.id}
                onClick={() => handleRecordRecurring(rule.id)}
                className="shrink-0 h-8 px-3.5 rounded-full finora-cta-btn text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <CheckCircle2 size={13} /> Catat
              </button>
            </div>
          ))}
        </section>
      )}

      {/* 6. Sumber Dana Carousel */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[15px] font-bold text-slate-900">Sumber Dana</h2>
          <div className="flex items-center gap-2">
            <Link
              to="/settings/wallets"
              className="text-xs font-bold text-slate-400 hover:text-slate-700 transition-colors"
            >
              Kelola
            </Link>
            <button
              type="button"
              onClick={() => {
                setEditingWallet(null);
                setWalletModalOpen(true);
              }}
              className="w-7 h-7 rounded-full bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Tambah Sumber Dana"
              aria-label="Tambah Sumber Dana"
            >
              <Plus size={14} strokeWidth={2.6} />
            </button>
          </div>
        </div>

        {walletsWithBalance.length === 0 ? (
          <div className="finora-card rounded-[26px] p-5 flex flex-col items-center text-center space-y-2.5">
            <img
              src="/assets/avatars/minty.jpg"
              alt="Tambah Sumber Dana"
              className="w-16 h-16 rounded-2xl object-cover shadow-sm"
            />
            <p className="text-xs text-slate-500 max-w-xs">
              Belum ada sumber dana. Tambahkan akun <strong>Gaji</strong>, <strong>Bank</strong>, atau <strong>Tabungan</strong>!
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingWallet(null);
                setWalletModalOpen(true);
              }}
              className="h-9 px-4 rounded-full finora-cta-btn text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Tambah Sumber Dana
            </button>
          </div>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {walletsWithBalance.map((w) => {
              const isExcluded = Boolean(w.is_archived);
              const accentColor = w.color || '#2875fb';
              return (
                <div
                  key={w.id}
                  onClick={() => {
                    setEditingWallet(w);
                    setWalletModalOpen(true);
                  }}
                  className={`finora-card min-w-[174px] rounded-[24px] p-3.5 hover:border-sky-300 active:scale-[0.985] transition-all cursor-pointer shrink-0 space-y-3 ${
                    isExcluded ? 'border-dashed border-amber-300 bg-amber-50/30' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="w-9 h-9 rounded-2xl flex items-center justify-center text-white shadow-sm"
                      style={{
                        backgroundColor: accentColor,
                        opacity: isExcluded ? 0.72 : 1,
                      }}
                    >
                      <WalletIcon type={w.wallet_type} />
                    </div>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                        isExcluded
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {isExcluded
                        ? 'Excl'
                        : WALLET_TYPE_LABEL[w.wallet_type] || w.wallet_type}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-slate-500 truncate">{w.name}</p>
                    <p className="text-[15px] font-bold font-mono tabular-nums text-slate-900 mt-0.5 truncate">
                      {formatIDR(w.current_balance, hideBalance)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 7. Active Goals Mini Preview */}
      {activeGoals.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[15px] font-bold text-slate-900">Target Tabungan</h2>
            <Link to="/goals" className="text-xs font-bold text-sky-600 hover:underline">
              Semua →
            </Link>
          </div>

          <div className="space-y-2">
            {activeGoals.map((goal) => {
              const m = calculateGoalProgress(goal);
              const accent = goal.color || '#2875fb';
              const goalSegs = Math.min(
                6,
                Math.max(m.progressPct > 0 ? 1 : 0, Math.round((m.progressPct / 100) * 6))
              );
              return (
                <Link
                  key={goal.id}
                  to="/goals"
                  className="finora-card block rounded-[24px] p-3.5 space-y-2.5 hover:border-sky-300 transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: accent }}
                      >
                        <Target size={15} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">
                          {goal.title}
                        </p>
                        <p className="text-[10.5px] text-slate-400 font-mono tabular-nums">
                          Kurang {formatIDR(m.shortageAmount, hideBalance)}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-700 font-mono text-[11px] font-extrabold shrink-0">
                      {m.progressPct}%
                    </span>
                  </div>

                  <div className="grid grid-cols-6 gap-1.5" aria-hidden="true">
                    {[0, 1, 2, 3, 4, 5].map((idx) => (
                      <span
                        key={idx}
                        className="h-2 rounded-full transition-all"
                        style={{
                          backgroundColor: idx < goalSegs ? accent : '#eef2f8',
                        }}
                      />
                    ))}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 8. Today's / Recent Activity List (matches "Today's Habits" clean soft rows) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[15px] font-bold text-slate-900">Aktivitas Terkini</h2>
          <div className="flex items-center gap-2">
            <Link
              to="/transactions"
              className="text-xs font-bold text-slate-400 hover:text-slate-700 transition-colors"
            >
              Semua
            </Link>
            <button
              type="button"
              onClick={() => onOpenTxModal('expense')}
              className="w-7 h-7 rounded-full bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Tambah Transaksi"
            >
              <Plus size={14} strokeWidth={2.6} />
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {transactions.length === 0 ? (
            <div className="finora-card rounded-[26px] p-5 flex flex-col items-center text-center space-y-2.5">
              <img
                src="/assets/avatars/coco.jpg"
                alt="Belum Ada Transaksi"
                className="w-16 h-16 rounded-2xl object-cover shadow-sm"
              />
              <p className="text-xs text-slate-500 max-w-xs">
                Belum ada transaksi tercatat. Ketuk tombol <strong>+</strong> atau scan struk belanjamu!
              </p>
            </div>
          ) : (
            transactions.slice(0, 5).map((tx) => {
              const cat = tx.category_id ? catMap.get(tx.category_id) : undefined;
              const CatIcon =
                tx.type === 'transfer' ? ArrowLeftRight : getCategoryIcon(cat?.icon);
              const iconBg =
                tx.type === 'transfer'
                  ? '#2875fb'
                  : cat?.color || (tx.type === 'income' ? '#10b981' : '#f97316');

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
                  roundedClassName="rounded-[22px]"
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
                    className="finora-card flex items-center justify-between gap-3 p-3.5 rounded-[22px] hover:border-sky-200 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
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
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-sky-50 text-[9px] font-extrabold text-sky-700 shrink-0">
                              <Receipt size={9} /> Struk
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{sub}</p>
                      </div>
                    </div>

                    <p
                      className={`text-xs font-bold font-mono tabular-nums shrink-0 ${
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
