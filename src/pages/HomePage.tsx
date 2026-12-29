import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowUpRight,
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
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { BrandMark } from '@/components/common/BrandMark';
import { useConfirm } from '@/components/common/ConfirmDialog';
import {
  advanceDueDate,
  createTransaction,
  deleteTransaction,
  updateRecurringRule,
} from '@/lib/finance-db';
import {
  formatCompactIDR,
  formatDateID,
  formatIDR,
  formatMonthLabel,
  getMonthKey,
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
  const totalGoalTarget = useMemo(
    () => goals.reduce((s, g) => s + (Number(g.target_amount) || 0), 0),
    [goals]
  );
  const overallGoalPct =
    totalGoalTarget > 0 ? Math.min(100, Math.round((totalGoalSaved / totalGoalTarget) * 100)) : 0;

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

  const daysElapsed = Math.max(1, new Date().getDate());
  const dailyAvgExpense = Math.round(monthlyReport.totalExpense / daysElapsed);
  const topExpenseCategory = monthlyReport.expenseByCategory[0]?.name || null;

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
      {/* 1. Sovereign Private Wealth Hero Card */}
      <section className="finora-blue-card rounded-[30px] p-5 text-white relative overflow-hidden">
        {/* Seamless Batik Kawung Heritage Filigree */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 mix-blend-overlay"
          style={{
            backgroundImage: "url('/assets/batik-card-pattern.svg')",
            backgroundSize: '150px 150px',
            backgroundRepeat: 'repeat',
          }}
        />

        {/* Stylized Mega Mendung Cloud Wave Motif */}
        <img
          src="/assets/batik-mega-mendung.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-1 right-0 w-52 h-auto opacity-80"
        />

        {/* Ambient Champagne & Sapphire Glows */}
        <div className="pointer-events-none absolute -bottom-12 -left-10 w-40 h-40 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute -top-8 right-8 w-32 h-32 rounded-full bg-amber-300/15 blur-2xl" />

        <div className="relative z-10 space-y-4">
          {/* Top Executive Status Bar */}
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full bg-white/15 border border-white/25 backdrop-blur-md text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/95">
              <BrandMark size={16} />
              <span>Private Vault &bull; {formatMonthLabel(monthKey)}</span>
            </span>

            <button
              type="button"
              onClick={toggleHideBalance}
              aria-label={hideBalance ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
              title={hideBalance ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/18 hover:bg-white/28 border border-white/30 text-[10.5px] font-extrabold text-white backdrop-blur-md transition-colors cursor-pointer"
            >
              {hideBalance ? <EyeOff size={12} /> : <Eye size={12} />}
              <span>{hideBalance ? 'Tampil' : 'Sembunyi'}</span>
            </button>
          </div>

          {/* Center Sculptural Balance Display */}
          <div className="space-y-2 pt-0.5">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/75">
              Total Net Balance
            </p>
            <p className="text-[31px] sm:text-[34px] font-bold font-mono tabular-nums leading-none tracking-tight drop-shadow-sm">
              {isLoading ? '...' : formatIDR(totalNetBalance, hideBalance)}
            </p>

            {/* Live Cashflow Delta & Active Accounts Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold backdrop-blur-md border ${
                  monthDelta >= 0
                    ? 'bg-emerald-400/20 border-emerald-200/35 text-emerald-50'
                    : 'bg-rose-400/25 border-rose-200/35 text-rose-50'
                }`}
              >
                {monthDelta >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                <span className="font-mono tabular-nums">
                  {monthDelta >= 0 ? 'Surplus +' : 'Defisit -'}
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/20 hover:bg-black/30 border border-white/18 text-[10.5px] text-white/90 font-bold backdrop-blur-md transition-colors whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                <Wallet size={10.5} className="text-white/80" />
                <span className="font-mono tabular-nums">
                  {activeWallets.length} Aktif
                  {excludedWalletsCount > 0 ? ` · ${excludedWalletsCount} Excl` : ''}
                </span>
              </Link>
            </div>
          </div>

          {/* Bottom 3-Column Frosted Crystal Cashflow Ledger */}
          <div className="grid grid-cols-3 gap-2 pt-3.5 border-t border-white/20">
            <div className="rounded-2xl bg-white/[0.14] backdrop-blur-md px-3 py-2.5 border border-white/20 shadow-inner">
              <p className="text-[9.5px] text-white/80 font-bold uppercase tracking-wider flex items-center gap-1">
                <span className="w-4 h-4 rounded-full bg-emerald-400/25 flex items-center justify-center">
                  <TrendingUp size={9} className="text-emerald-200" />
                </span>
                Masuk
              </p>
              <p className="text-xs font-bold font-mono tabular-nums mt-1 truncate">
                {formatCompactIDR(monthlyReport.totalIncome, hideBalance)}
              </p>
            </div>

            <div className="rounded-2xl bg-white/[0.14] backdrop-blur-md px-3 py-2.5 border border-white/20 shadow-inner">
              <p className="text-[9.5px] text-white/80 font-bold uppercase tracking-wider flex items-center gap-1">
                <span className="w-4 h-4 rounded-full bg-rose-400/25 flex items-center justify-center">
                  <TrendingDown size={9} className="text-rose-200" />
                </span>
                Keluar
              </p>
              <p className="text-xs font-bold font-mono tabular-nums mt-1 truncate">
                {formatCompactIDR(monthlyReport.totalExpense, hideBalance)}
              </p>
            </div>

            <div className="rounded-2xl bg-white/[0.14] backdrop-blur-md px-3 py-2.5 border border-white/20 shadow-inner">
              <p className="text-[9.5px] text-white/80 font-bold uppercase tracking-wider flex items-center gap-1">
                <span className="w-4 h-4 rounded-full bg-amber-300/25 flex items-center justify-center">
                  <Sparkles size={9} className="text-amber-200" />
                </span>
                Rasio
              </p>
              <p className="text-xs font-bold font-mono tabular-nums mt-1 truncate">
                {monthlyReport.savingsRatePct}% Save
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Executive Quick-Action Medallion Dock (Circular Icons — Never Boxy) */}
      <section className="finora-card rounded-[28px] p-3">
        <div className="grid grid-cols-4 gap-2 text-center">
          <button
            type="button"
            onClick={() => onOpenTxModal('expense')}
            className="rounded-2xl py-2 px-1 flex flex-col items-center gap-1.5 hover:bg-sky-50/70 active:scale-95 transition-all group cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-sky-50 to-sky-100/90 border border-sky-200/80 text-sky-700 shadow-sm group-hover:scale-105 flex items-center justify-center transition-transform">
              <Camera size={19} strokeWidth={2.2} />
            </div>
            <div>
              <span className="block font-display text-[11.5px] font-bold text-slate-900 leading-tight">
                Struk AI
              </span>
              <span className="block text-[9.5px] font-semibold text-slate-400">
                Scan OCR
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenTxModal('income')}
            className="rounded-2xl py-2 px-1 flex flex-col items-center gap-1.5 hover:bg-emerald-50/70 active:scale-95 transition-all group cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-50 to-emerald-100/90 border border-emerald-200/80 text-emerald-600 shadow-sm group-hover:scale-105 flex items-center justify-center transition-transform">
              <TrendingUp size={19} strokeWidth={2.2} />
            </div>
            <div>
              <span className="block font-display text-[11.5px] font-bold text-slate-900 leading-tight">
                Masuk
              </span>
              <span className="block text-[9.5px] font-semibold text-slate-400">
                Pemasukan
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenTxModal('transfer')}
            className="rounded-2xl py-2 px-1 flex flex-col items-center gap-1.5 hover:bg-sky-50/70 active:scale-95 transition-all group cursor-pointer"
          >
            <div className="relative w-12 h-12 rounded-full finora-cta-btn text-white group-hover:scale-105 flex items-center justify-center transition-transform">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-1 rounded-full border border-white/25"
              />
              <Send size={17} strokeWidth={2.3} />
            </div>
            <div>
              <span className="block font-display text-[11.5px] font-bold text-slate-900 leading-tight">
                Transfer
              </span>
              <span className="block text-[9.5px] font-semibold text-slate-400">
                Antar Akun
              </span>
            </div>
          </button>

          <Link
            to="/goals"
            className="rounded-2xl py-2 px-1 flex flex-col items-center gap-1.5 hover:bg-amber-50/70 active:scale-95 transition-all group"
          >
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-50 to-amber-100/90 border border-amber-200/80 text-amber-600 shadow-sm group-hover:scale-105 flex items-center justify-center transition-transform">
              <Target size={19} strokeWidth={2.2} />
            </div>
            <div>
              <span className="block font-display text-[11.5px] font-bold text-slate-900 leading-tight">
                Goals
              </span>
              <span className="block text-[9.5px] font-semibold text-slate-400">
                Tabungan
              </span>
            </div>
          </Link>
        </div>
      </section>

      {/* 3. Recurring Due Reminders */}
      {dueRules.length > 0 && (
        <section className="finora-card rounded-[24px] bg-gradient-to-br from-amber-50/95 via-white to-amber-50/60 border-amber-200/90 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
            <span className="w-7 h-7 rounded-full bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <Repeat size={13} />
            </span>
            <span>Jadwal Rutin Jatuh Tempo ({dueRules.length})</span>
          </div>
          {dueRules.map((rule) => (
            <div
              key={rule.id}
              className="flex items-center justify-between gap-2 bg-white/95 rounded-2xl p-3 border border-amber-200/70 shadow-sm"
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

      {/* 4. Sumber Dana — Private Account Cards Carousel */}
      <section className="space-y-2.5">
        <div className="flex items-end justify-between gap-2 px-0.5">
          <div>
            <p className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-sky-700/80">
              Portofolio Likuiditas
            </p>
            <h2 className="text-[15px] font-bold text-slate-900 mt-0.5">
              Sumber Dana
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/settings/wallets"
              className="h-7 px-2.5 rounded-full bg-slate-100 hover:bg-slate-200/80 text-[11px] font-bold text-slate-600 inline-flex items-center transition-colors"
            >
              Kelola
            </Link>
            <button
              type="button"
              onClick={() => {
                setEditingWallet(null);
                setWalletModalOpen(true);
              }}
              className="h-7 px-3 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200/80 text-[11px] font-extrabold text-sky-700 inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Plus size={13} /> Tambah
            </button>
          </div>
        </div>

        {walletsWithBalance.length === 0 ? (
          <div className="finora-card rounded-[26px] p-5 flex flex-col items-center text-center space-y-3">
            <img
              src="/assets/empty-wallet.svg"
              alt="Dompet Kosong"
              className="w-28 h-22 object-contain"
            />
            <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
              Belum ada sumber dana tercatat. Tambahkan rekening <strong>Gaji</strong>,{' '}
              <strong>Bank</strong>, atau <strong>Tabungan</strong> Anda.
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
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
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
                  className={`finora-card relative overflow-hidden min-w-[186px] rounded-[26px] p-4 hover:border-sky-300 active:scale-[0.985] transition-all cursor-pointer shrink-0 space-y-3.5 group ${
                    isExcluded ? 'border-dashed border-amber-300/90 bg-amber-50/30' : ''
                  }`}
                >
                  {/* Soft Radial Color Aura in Top-Right */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full blur-2xl opacity-25 transition-opacity group-hover:opacity-40"
                    style={{ backgroundColor: accentColor }}
                  />

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div
                      className="w-10 h-10 rounded-full ring-2 ring-white flex items-center justify-center text-white shadow-md"
                      style={{
                        backgroundColor: accentColor,
                        opacity: isExcluded ? 0.72 : 1,
                      }}
                    >
                      <WalletIcon type={w.wallet_type} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                          isExcluded
                            ? 'bg-amber-100 text-amber-800 border border-amber-200/80'
                            : 'bg-slate-100/90 text-slate-700 border border-slate-200/80'
                        }`}
                      >
                        {isExcluded
                          ? 'Exclude'
                          : WALLET_TYPE_LABEL[w.wallet_type] || w.wallet_type}
                      </span>
                      <span className="w-6 h-6 rounded-full bg-slate-100/80 group-hover:bg-sky-50 flex items-center justify-center text-slate-400 group-hover:text-sky-600 transition-colors">
                        <Pencil size={10} />
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10 space-y-0.5">
                    <p className="text-xs font-bold text-slate-500 truncate">
                      {w.name}
                    </p>
                    <p className="text-[16px] font-bold font-mono tabular-nums text-slate-900 tracking-tight truncate">
                      {formatIDR(w.current_balance, hideBalance)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Portfolio Pulse — 2x2 Executive Bento Insights */}
      <section className="space-y-2.5">
        <div className="flex items-end justify-between px-0.5">
          <div>
            <p className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-sky-700/80">
              Ringkasan Eksekutif
            </p>
            <h2 className="text-[15px] font-bold text-slate-900 mt-0.5">
              Portfolio Pulse
            </h2>
          </div>
          <Link
            to="/reports"
            className="inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-700 bg-sky-50 border border-sky-200/80 px-3 py-1 rounded-full hover:bg-sky-100 transition-colors"
          >
            <span>Analitik</span>
            <ArrowUpRight size={12} />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {/* Income Card */}
          <div className="finora-card relative overflow-hidden rounded-[24px] p-3.5 space-y-2.5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -top-6 w-20 h-20 rounded-full bg-emerald-200/40 blur-2xl"
            />
            <div className="relative z-10 flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-500">
                <span className="w-7 h-7 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center">
                  <TrendingUp size={13} />
                </span>
                Arus Masuk
              </span>
              {monthlyReport.incomeDeltaPct !== null && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/60 text-[9.5px] font-extrabold font-mono text-emerald-700 shrink-0">
                  {monthlyReport.incomeDeltaPct >= 0
                    ? `+${monthlyReport.incomeDeltaPct}%`
                    : `${monthlyReport.incomeDeltaPct}%`}
                </span>
              )}
            </div>
            <div className="relative z-10">
              <p className="text-[17px] font-bold font-mono tabular-nums text-slate-900 truncate">
                {formatCompactIDR(monthlyReport.totalIncome, hideBalance)}
              </p>
              <p className="text-[10.5px] font-medium text-slate-400 truncate mt-0.5">
                Total pemasukan bulan ini
              </p>
            </div>
          </div>

          {/* Expense Card */}
          <div className="finora-card relative overflow-hidden rounded-[24px] p-3.5 space-y-2.5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -top-6 w-20 h-20 rounded-full bg-rose-200/40 blur-2xl"
            />
            <div className="relative z-10 flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-500">
                <span className="w-7 h-7 rounded-full bg-rose-50 border border-rose-200/70 text-rose-600 flex items-center justify-center">
                  <TrendingDown size={13} />
                </span>
                Arus Keluar
              </span>
              {monthlyReport.expenseDeltaPct !== null && (
                <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200/60 text-[9.5px] font-extrabold font-mono text-rose-600 shrink-0">
                  {monthlyReport.expenseDeltaPct >= 0
                    ? `+${monthlyReport.expenseDeltaPct}%`
                    : `${monthlyReport.expenseDeltaPct}%`}
                </span>
              )}
            </div>
            <div className="relative z-10">
              <p className="text-[17px] font-bold font-mono tabular-nums text-slate-900 truncate">
                {formatCompactIDR(monthlyReport.totalExpense, hideBalance)}
              </p>
              <p className="text-[10.5px] font-medium text-slate-400 truncate mt-0.5">
                Rata-rata {formatCompactIDR(dailyAvgExpense, hideBalance)}/hari
              </p>
            </div>
          </div>

          {/* Activity Volume Card */}
          <div className="finora-card relative overflow-hidden rounded-[24px] p-3.5 space-y-2.5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -top-6 w-20 h-20 rounded-full bg-sky-200/45 blur-2xl"
            />
            <div className="relative z-10 flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-500">
                <span className="w-7 h-7 rounded-full bg-sky-50 border border-sky-200/70 text-sky-600 flex items-center justify-center">
                  <Receipt size={13} />
                </span>
                Aktivitas
              </span>
              <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200/60 text-[9.5px] font-extrabold text-sky-700">
                Bulan Ini
              </span>
            </div>
            <div className="relative z-10">
              <p className="text-[17px] font-bold font-mono tabular-nums text-slate-900">
                {monthlyReport.txCount}{' '}
                <span className="text-xs font-sans font-bold text-slate-400">mutasi</span>
              </p>
              <p className="text-[10.5px] font-medium text-slate-400 truncate mt-0.5">
                {topExpenseCategory ? `Top: ${topExpenseCategory}` : 'Belum ada pengeluaran'}
              </p>
            </div>
          </div>

          {/* Savings Portfolio Card */}
          <div className="finora-card relative overflow-hidden rounded-[24px] p-3.5 space-y-2.5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -top-6 w-20 h-20 rounded-full bg-amber-200/45 blur-2xl"
            />
            <div className="relative z-10 flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-500">
                <span className="w-7 h-7 rounded-full bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center">
                  <PiggyBank size={13} />
                </span>
                Tabungan
              </span>
              <span className="finora-gold-pill px-2 py-0.5 rounded-full text-[9.5px] font-extrabold font-mono">
                {goals.length > 0 ? `${overallGoalPct}%` : '0 Target'}
              </span>
            </div>
            <div className="relative z-10">
              <p className="text-[17px] font-bold font-mono tabular-nums text-slate-900 truncate">
                {formatCompactIDR(totalGoalSaved, hideBalance)}
              </p>
              <p className="text-[10.5px] font-medium text-slate-400 truncate mt-0.5">
                {goals.length > 0 ? `Dari ${goals.length} target aktif` : 'Buat target impianmu'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Monthly Budget Intelligence Card */}
      <section className="finora-card rounded-[26px] p-4 space-y-3.5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 w-28 h-28 rounded-full bg-sky-100/80 blur-2xl"
        />

        <div className="relative z-10 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-sky-50 to-sky-100 border border-sky-200/80 flex items-center justify-center shrink-0 shadow-sm">
              <img
                src="/assets/money-tip.svg"
                alt="Budget Bulanan"
                className="w-8 h-8 object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-bold text-slate-900">
                  Monthly Budget
                </h3>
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
                      ? 'Over Limit'
                      : budgetPct >= 80
                        ? 'Waspada'
                        : 'Terkendali'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                {effectiveBudget > 0
                  ? `${budgetPct}% dari kuota anggaran bulan ini`
                  : 'Tetapkan batas pengeluaran bulanan Anda'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            className="h-8 px-3.5 rounded-full finora-cta-btn text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 transition-transform active:scale-95 cursor-pointer"
          >
            <Pencil size={11} />
            {effectiveBudget > 0 ? 'Edit' : 'Atur'}
          </button>
        </div>

        {effectiveBudget > 0 ? (
          <div className="relative z-10 space-y-3">
            <div className="w-full h-3 rounded-full bg-slate-100 border border-slate-200/60 overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  monthlyReport.totalExpense > effectiveBudget
                    ? 'bg-gradient-to-r from-rose-500 to-rose-600'
                    : budgetPct >= 80
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500'
                      : 'finora-cta-btn'
                }`}
                style={{ width: `${Math.min(100, budgetPct)}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="finora-soft-box rounded-2xl px-2.5 py-2">
                <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  Terpakai
                </p>
                <p className="font-mono tabular-nums font-bold text-slate-900 mt-0.5 truncate">
                  {formatCompactIDR(monthlyReport.totalExpense, hideBalance)}
                </p>
              </div>
              <div className="finora-soft-box rounded-2xl px-2.5 py-2">
                <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  Limit
                </p>
                <p className="font-mono tabular-nums font-bold text-sky-700 mt-0.5 truncate">
                  {formatCompactIDR(effectiveBudget, hideBalance)}
                </p>
              </div>
              <div className="finora-soft-box rounded-2xl px-2.5 py-2">
                <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  {monthlyReport.totalExpense > effectiveBudget ? 'Lebih' : 'Tersisa'}
                </p>
                <p
                  className={`font-mono tabular-nums font-bold mt-0.5 truncate ${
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
          <div className="relative z-10 rounded-2xl bg-sky-50/75 border border-dashed border-sky-200 px-3.5 py-2.5 text-[11px] text-sky-900 flex items-center justify-between gap-2">
            <span>Belum ada kuota budget aktif untuk bulan ini.</span>
            <button
              type="button"
              onClick={() => setBudgetModalOpen(true)}
              className="font-extrabold text-sky-700 hover:underline shrink-0 cursor-pointer"
            >
              Pasang →
            </button>
          </div>
        )}
      </section>

      {/* 7. Active Goals Mini Spotlight */}
      {activeGoals.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-end justify-between px-0.5">
            <div>
              <p className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-sky-700/80">
                Rencana Masa Depan
              </p>
              <h2 className="text-[15px] font-bold text-slate-900 mt-0.5">
                Target Tabungan
              </h2>
            </div>
            <Link
              to="/goals"
              className="inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-700 bg-sky-50 border border-sky-200/80 px-3 py-1 rounded-full hover:bg-sky-100 transition-colors"
            >
              <span>Semua</span>
              <ArrowUpRight size={12} />
            </Link>
          </div>

          <div className="space-y-2.5">
            {activeGoals.map((goal) => {
              const m = calculateGoalProgress(goal);
              const accent = goal.color || '#0284c7';
              return (
                <Link
                  key={goal.id}
                  to="/goals"
                  className="finora-card block rounded-[24px] p-4 space-y-2.5 hover:border-sky-300 transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-full text-white flex items-center justify-center shrink-0 shadow-sm ring-2 ring-white"
                        style={{ backgroundColor: accent }}
                      >
                        <Target size={14} />
                      </span>
                      <span className="font-display text-xs font-bold text-slate-900 truncate">
                        {goal.title}
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 font-mono text-[11px] font-bold tabular-nums text-sky-700">
                      {m.progressPct}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${m.progressPct}%`, backgroundColor: accent }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span className="font-mono tabular-nums font-bold text-slate-700">
                      {formatCompactIDR(goal.current_amount, hideBalance)}
                    </span>
                    <span className="font-semibold font-mono tabular-nums text-amber-700">
                      Kurang {formatIDR(m.shortageAmount, hideBalance)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 8. Recent Activity Ledger (Swipe Kanan = Edit, Swipe Kiri = Hapus) */}
      <section className="space-y-2.5">
        <div className="flex items-end justify-between px-0.5">
          <div>
            <p className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-sky-700/80">
              Mutasi Terakhir
            </p>
            <h2 className="text-[15px] font-bold text-slate-900 mt-0.5">
              Aktivitas Terkini
            </h2>
          </div>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-700 bg-sky-50 border border-sky-200/80 px-3 py-1 rounded-full hover:bg-sky-100 transition-colors"
          >
            <span>Riwayat</span>
            <ArrowUpRight size={12} />
          </Link>
        </div>

        <div className="space-y-2">
          {transactions.length === 0 ? (
            <div className="finora-card rounded-[26px] p-6 flex flex-col items-center text-center space-y-2.5">
              <img
                src="/assets/receipt-scan.svg"
                alt="Catat Transaksi"
                className="w-32 h-24 object-contain"
              />
              <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                Belum ada mutasi tercatat. Ketuk tombol bundar <strong>+</strong> di kanan bawah atau scan foto struk belanja Anda!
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
                  roundedClassName="rounded-[24px]"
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
                    className="finora-card flex items-center justify-between gap-3 p-3.5 rounded-[24px] hover:border-sky-300 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-full border border-black/5 ring-2 ring-white shadow-sm flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${iconBg}18`,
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
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-sky-50 border border-sky-200/70 text-[9px] font-extrabold text-sky-700 shrink-0">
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
