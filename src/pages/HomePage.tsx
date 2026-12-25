import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  Repeat,
  Smartphone,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { advanceDueDate, createTransaction, updateRecurringRule } from '@/lib/finance-db';
import { formatCompactIDR, formatDateID, formatIDR, getMonthKey } from '@/lib/format';
import { buildMonthlyReport } from '@/lib/reports';
import { calculateGoalProgress } from '@/lib/savings';
import type { FinanceWallet, TransactionType } from '@/types/finance';
import { WalletFormModal } from '@/components/wallets/WalletFormModal';

interface HomePageProps {
  onOpenTxModal: (type?: TransactionType) => void;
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

export function HomePage({ onOpenTxModal }: HomePageProps) {
  const { hideBalance, user } = useFinanceAuth();
  const {
    activeWallets,
    totalNetBalance,
    categories,
    transactions,
    goals,
    recurringRules,
    isLoading,
    invalidateAll,
  } = useFinanceData();

  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<FinanceWallet | null>(null);
  const [processingRuleId, setProcessingRuleId] = useState<string | null>(null);

  const monthKey = getMonthKey();
  const monthlyReport = useMemo(
    () => buildMonthlyReport(transactions, categories, monthKey),
    [transactions, categories, monthKey]
  );

  const activeGoals = useMemo(
    () => goals.filter((g) => g.status !== 'completed').slice(0, 3),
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
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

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
      await invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal mencatat transaksi rutin.');
    } finally {
      setProcessingRuleId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Hero Total Balance Card */}
      <section className="rounded-3xl bg-gradient-to-br from-sky-500 via-sky-600 to-sky-700 text-white p-5 shadow-lg shadow-sky-600/20 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-sky-100">Total Saldo Bersih</p>
            <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5 font-mono">
              {isLoading ? '...' : formatIDR(totalNetBalance, hideBalance)}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-bold">
            {activeWallets.length} Sumber Dana
          </span>
        </div>

        {/* Month In / Out Pills */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/12 border border-white/15 px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-sky-100 font-semibold">
              <TrendingUp size={13} className="text-emerald-300" />
              <span>Masuk Bulan Ini</span>
            </div>
            <p className="text-sm font-extrabold mt-0.5 font-mono">
              {formatCompactIDR(monthlyReport.totalIncome, hideBalance)}
            </p>
          </div>

          <div className="rounded-2xl bg-white/12 border border-white/15 px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-sky-100 font-semibold">
              <TrendingDown size={13} className="text-rose-300" />
              <span>Keluar Bulan Ini</span>
            </div>
            <p className="text-sm font-extrabold mt-0.5 font-mono">
              {formatCompactIDR(monthlyReport.totalExpense, hideBalance)}
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-4 gap-2 pt-1">
          <button
            type="button"
            onClick={() => onOpenTxModal('expense')}
            className="rounded-2xl bg-white/15 hover:bg-white/25 py-2.5 px-1 flex flex-col items-center gap-1 text-[11px] font-bold transition-colors"
          >
            <Camera size={17} />
            <span>Foto Struk</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenTxModal('income')}
            className="rounded-2xl bg-white/15 hover:bg-white/25 py-2.5 px-1 flex flex-col items-center gap-1 text-[11px] font-bold transition-colors"
          >
            <TrendingUp size={17} />
            <span>Pemasukan</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenTxModal('transfer')}
            className="rounded-2xl bg-white/15 hover:bg-white/25 py-2.5 px-1 flex flex-col items-center gap-1 text-[11px] font-bold transition-colors"
          >
            <ArrowLeftRight size={17} />
            <span>Transfer</span>
          </button>
          <Link
            to="/goals"
            className="rounded-2xl bg-white/15 hover:bg-white/25 py-2.5 px-1 flex flex-col items-center gap-1 text-[11px] font-bold transition-colors"
          >
            <Target size={17} />
            <span>Target</span>
          </Link>
        </div>
      </section>

      {/* 2. Recurring Due Reminders */}
      {dueRules.length > 0 && (
        <section className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800 dark:text-amber-300">
            <Repeat size={14} />
            <span>Jadwal Rutin Jatuh Tempo ({dueRules.length})</span>
          </div>
          <div className="space-y-2">
            {dueRules.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-amber-200/80 dark:border-amber-800/50"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                    {rule.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatIDR(rule.amount, hideBalance)} • Tempo {formatDateID(rule.next_due_date)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={processingRuleId === rule.id}
                  onClick={() => handleRecordRecurring(rule.id)}
                  className="shrink-0 h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold flex items-center gap-1"
                >
                  <CheckCircle2 size={13} />
                  <span>Catat</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Sumber Dana (Wallets) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-800 dark:text-white">
            Sumber Dana
          </h2>
          <button
            type="button"
            onClick={() => {
              setEditingWallet(null);
              setWalletModalOpen(true);
            }}
            className="text-xs font-bold text-sky-600 dark:text-sky-400 inline-flex items-center gap-1"
          >
            <Plus size={14} /> Tambah Sumber Dana
          </button>
        </div>

        {activeWallets.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-4 text-center space-y-2">
            <p className="text-xs text-slate-500">
              Belum ada sumber dana. Tambahkan sumber dana seperti <strong>Gaji</strong> atau{' '}
              <strong>Tabungan</strong> untuk mulai mencatat!
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingWallet(null);
                setWalletModalOpen(true);
              }}
              className="h-9 px-4 rounded-xl bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus size={14} /> Buat Sumber Dana Pertama
            </button>
          </div>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {activeWallets.map((w) => (
              <div
                key={w.id}
                onClick={() => {
                  setEditingWallet(w);
                  setWalletModalOpen(true);
                }}
                className="min-w-[164px] rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-3.5 shadow-sm hover:border-sky-400 transition-colors cursor-pointer shrink-0 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-white"
                    style={{ backgroundColor: w.color || '#0284c7' }}
                  >
                    <WalletIcon type={w.wallet_type} />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-sky-300">
                      {WALLET_TYPE_LABEL[w.wallet_type] || w.wallet_type}
                    </span>
                    <Pencil size={12} className="text-slate-400" />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                    {w.name}
                  </p>
                  <p className="text-sm font-extrabold font-mono text-slate-900 dark:text-white mt-0.5">
                    {formatIDR(w.current_balance, hideBalance)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Target Tabungan Aktif */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-800 dark:text-white">
            Target Tabungan
          </h2>
          <Link
            to="/goals"
            className="text-xs font-bold text-sky-600 dark:text-sky-400 inline-flex items-center gap-1"
          >
            Semua Target <ArrowRight size={13} />
          </Link>
        </div>

        {activeGoals.length === 0 ? (
          <Link
            to="/goals"
            className="block rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-4 text-center text-xs text-slate-500 hover:border-sky-400 transition-colors"
          >
            Belum ada target tabungan aktif. Ketuk untuk membuat target baru!
          </Link>
        ) : (
          <div className="space-y-2.5">
            {activeGoals.map((goal) => {
              const m = calculateGoalProgress(goal);
              return (
                <Link
                  key={goal.id}
                  to="/goals"
                  className="block rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-3.5 shadow-sm space-y-2 hover:border-sky-400 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-slate-800 dark:text-white truncate">
                      {goal.title}
                    </p>
                    <span className="text-[11px] font-extrabold text-sky-600 dark:text-sky-400 shrink-0">
                      {m.progressPct}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-sky-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${m.progressPct}%`,
                        backgroundColor: goal.color || '#0284c7',
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Terkumpul {formatCompactIDR(goal.current_amount, hideBalance)}</span>
                    <span className="font-bold text-amber-600 dark:text-amber-400">
                      Kurang {formatIDR(m.shortageAmount, hideBalance)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Transaksi Terakhir */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-800 dark:text-white">
            Transaksi Terakhir
          </h2>
          <Link
            to="/transactions"
            className="text-xs font-bold text-sky-600 dark:text-sky-400 inline-flex items-center gap-1"
          >
            Lihat Semua <ArrowRight size={13} />
          </Link>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 divide-y divide-sky-100 dark:divide-slate-800 overflow-hidden">
          {transactions.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-500">
              Belum ada transaksi tercatat. Tap tombol <strong>+</strong> di bawah untuk mencatat!
            </div>
          ) : (
            transactions.slice(0, 5).map((tx) => {
              const title =
                tx.merchant ||
                (tx.category_id ? catMap.get(tx.category_id) : null) ||
                (tx.type === 'transfer' ? 'Transfer Saldo' : 'Transaksi');
              const sub =
                tx.type === 'transfer'
                  ? `${walletMap.get(tx.wallet_id) || '-'} → ${
                      walletMap.get(tx.destination_wallet_id || '') || '-'
                    }`
                  : `${walletMap.get(tx.wallet_id) || '-'} • ${formatDateID(tx.occurred_at)}`;

              return (
                <Link
                  key={tx.id}
                  to="/transactions"
                  className="flex items-center justify-between gap-3 p-3.5 hover:bg-sky-50/50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        tx.type === 'income'
                          ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                          : tx.type === 'transfer'
                            ? 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400'
                            : 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? (
                        <TrendingUp size={16} />
                      ) : tx.type === 'transfer' ? (
                        <ArrowLeftRight size={16} />
                      ) : (
                        <TrendingDown size={16} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                          {title}
                        </p>
                        {tx.receipt_path && (
                          <Receipt size={12} className="text-sky-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                        <Clock size={10} /> {sub}
                      </p>
                    </div>
                  </div>
                  <p
                    className={`text-xs font-extrabold font-mono shrink-0 ${
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : tx.type === 'transfer'
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                    {formatIDR(tx.amount, hideBalance)}
                  </p>
                </Link>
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
    </div>
  );
}
