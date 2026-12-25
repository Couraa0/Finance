import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Pencil,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { deleteSavingsGoal } from '@/lib/finance-db';
import { formatCompactIDR, formatDateID, formatIDR } from '@/lib/format';
import { calculateGoalProgress } from '@/lib/savings';
import { SwipeableRow } from '@/components/common/SwipeableRow';
import type { ContributionType, FinanceSavingsGoal } from '@/types/finance';
import { GoalContributionModal, GoalFormModal } from '@/components/goals/GoalModals';

export function GoalsPage() {
  const { hideBalance } = useFinanceAuth();
  const confirm = useConfirm();
  const { goals, contributions, wallets, invalidateAll } = useFinanceData();

  const [goalTab, setGoalTab] = useState<'active' | 'completed' | 'all'>('active');
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<FinanceSavingsGoal | null>(null);
  const [contribGoal, setContribGoal] = useState<FinanceSavingsGoal | null>(null);
  const [contribMode, setContribMode] = useState<ContributionType>('deposit');

  const summary = useMemo(() => {
    let totalSaved = 0;
    let totalTarget = 0;
    for (const g of goals) {
      totalSaved += Number(g.current_amount) || 0;
      totalTarget += Number(g.target_amount) || 0;
    }
    return {
      totalSaved,
      totalTarget,
      totalShortage: Math.max(0, totalTarget - totalSaved),
      completedCount: goals.filter((g) => g.current_amount >= g.target_amount).length,
    };
  }, [goals]);

  const filteredGoals = useMemo(() => {
    if (goalTab === 'active') return goals.filter((g) => g.current_amount < g.target_amount);
    if (goalTab === 'completed') return goals.filter((g) => g.current_amount >= g.target_amount);
    return goals;
  }, [goals, goalTab]);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);

  const handleQuickDeleteGoal = async (goal: FinanceSavingsGoal) => {
    const ok = await confirm({
      title: 'Hapus Target Tabungan?',
      description: 'Target tabungan beserta riwayat progresnya akan dihapus permanen.',
      highlight: goal.title,
      confirmText: 'Ya, Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteSavingsGoal(goal.id);
      toast.success('Target tabungan dihapus.');
      await invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menghapus target.');
    }
  };

  return (
    <div className="space-y-4">
      {/* "Build Your Future" Blue Mountain Banner Card (Finora Screen #6 style) */}
      <section className="relative rounded-[24px] overflow-hidden shadow-md shadow-sky-600/20">
        <img
          src="/assets/goals-banner.svg"
          alt="Build Your Future"
          className="w-full h-36 object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-sky-950/75 via-sky-900/45 to-transparent p-5 flex flex-col justify-between text-white">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold leading-tight">Build Your Future</h2>
              <p className="text-[11px] text-sky-100 mt-0.5 max-w-[200px]">
                Terkumpul {formatCompactIDR(summary.totalSaved, hideBalance)} • Kurang{' '}
                {formatCompactIDR(summary.totalShortage, hideBalance)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingGoal(null);
                setGoalFormOpen(true);
              }}
              className="h-9 px-3.5 rounded-full bg-white text-sky-700 font-extrabold text-xs flex items-center gap-1 shadow-sm shrink-0"
            >
              <Plus size={14} /> Target
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm">
              {summary.completedCount}/{goals.length} Tercapai
            </span>
          </div>
        </div>
      </section>

      {/* Pill Filter Tabs */}
      <div className="flex items-center gap-1.5">
        {(
          [
            { id: 'active', label: 'My Goals' },
            { id: 'completed', label: 'Tercapai' },
            { id: 'all', label: 'Semua' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setGoalTab(t.id)}
            className={`h-8 px-4 rounded-full text-xs font-bold transition-all ${
              goalTab === t.id
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Goals List */}
      {filteredGoals.length === 0 ? (
        <div className="finora-card rounded-[24px] p-6 flex flex-col items-center text-center space-y-3">
          <img
            src="/assets/empty-wallet.svg"
            alt="Target Tabungan"
            className="w-32 h-24 object-contain"
          />
          <p className="text-xs text-slate-500">
            {goals.length === 0
              ? 'Buat target tabungan untuk melacak progres dan tahu kurang berapa lagi untuk mencapainya.'
              : 'Tidak ada target di tab ini.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setGoalFormOpen(true);
            }}
            className="h-10 px-4 rounded-full bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus size={14} /> Buat Target Tabungan
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGoals.map((goal) => {
            const m = calculateGoalProgress(goal);
            const recentContribs = contributions
              .filter((c) => c.goal_id === goal.id)
              .slice(0, 2);

            return (
              <SwipeableRow
                key={goal.id}
                roundedClassName="rounded-[22px]"
                leftActions={[
                  {
                    label: 'Setor',
                    icon: <ArrowDownLeft size={15} />,
                    tone: 'success',
                    onTrigger: () => {
                      setContribGoal(goal);
                      setContribMode('deposit');
                    },
                  },
                ]}
                rightActions={[
                  {
                    label: 'Edit',
                    icon: <Pencil size={14} />,
                    tone: 'primary',
                    onTrigger: () => {
                      setEditingGoal(goal);
                      setGoalFormOpen(true);
                    },
                  },
                  {
                    label: 'Hapus',
                    icon: <Trash2 size={14} />,
                    tone: 'danger',
                    onTrigger: () => void handleQuickDeleteGoal(goal),
                  },
                ]}
              >
                <article className="finora-card rounded-[22px] p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: goal.color || '#0284c7' }}
                    >
                      <Target size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-extrabold text-slate-900 truncate">
                          {goal.title}
                        </h3>
                        {m.isCompleted && (
                          <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {formatCompactIDR(goal.current_amount, hideBalance)} /{' '}
                        {formatCompactIDR(goal.target_amount, hideBalance)}
                        {goal.wallet_id ? ` • ${walletMap.get(goal.wallet_id) || ''}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-extrabold tabular-nums text-sky-600">{m.progressPct}%</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGoal(goal);
                        setGoalFormOpen(true);
                      }}
                      className="w-7 h-7 rounded-lg bg-slate-100 text-slate-500 hover:text-sky-600 flex items-center justify-center"
                      title="Edit Target"
                    >
                      <Pencil size={13} />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${m.progressPct}%`,
                      backgroundColor: m.isCompleted ? '#10b981' : goal.color || '#0284c7',
                    }}
                  />
                </div>

                {/* Tracking Kekurangan */}
                <div className="finora-soft-box rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                  <span className="font-semibold text-slate-600">
                    {m.isCompleted
                      ? 'Target tercapai!'
                      : `Kurang ${formatIDR(m.shortageAmount, hideBalance)} lagi`}
                  </span>
                  {goal.target_date && !m.isCompleted && (
                    <span className="inline-flex items-center gap-1 text-sky-700 font-bold">
                      <Calendar size={11} />
                      {m.isOverdue
                        ? 'Lewat target'
                        : `${formatCompactIDR(m.requiredPerMonth || 0, hideBalance)}/bln`}
                      {' · '}
                      {formatDateID(goal.target_date)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setContribGoal(goal);
                      setContribMode('deposit');
                    }}
                    className="h-9 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <ArrowDownLeft size={14} /> Setor
                  </button>
                  <button
                    type="button"
                    disabled={goal.current_amount <= 0}
                    onClick={() => {
                      setContribGoal(goal);
                      setContribMode('withdraw');
                    }}
                    className="h-9 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <ArrowUpRight size={14} /> Tarik
                  </button>
                </div>

                {recentContribs.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    {recentContribs.map((c) => (
                      <div key={c.id} className="flex justify-between text-[11px] text-slate-500">
                        <span className="truncate">
                          {c.notes || (c.type === 'deposit' ? 'Setoran' : 'Penarikan')} •{' '}
                          {formatDateID(c.occurred_at)}
                        </span>
                        <span
                          className={`font-mono tabular-nums font-bold shrink-0 ${
                            c.type === 'deposit' ? 'text-emerald-600' : 'text-amber-600'
                          }`}
                        >
                          {c.type === 'deposit' ? '+' : '-'}
                          {formatIDR(c.amount, hideBalance)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                </article>
              </SwipeableRow>
            );
          })}
        </div>
      )}

      <GoalFormModal
        open={goalFormOpen}
        goal={editingGoal}
        wallets={wallets}
        onClose={() => setGoalFormOpen(false)}
        onSaved={invalidateAll}
      />

      <GoalContributionModal
        goal={contribGoal}
        mode={contribMode}
        wallets={wallets}
        onClose={() => setContribGoal(null)}
        onSaved={invalidateAll}
      />
    </div>
  );
}
