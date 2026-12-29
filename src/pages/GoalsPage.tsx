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
import { BrandMark } from '@/components/common/BrandMark';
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
      overallPct:
        totalTarget > 0
          ? Math.min(100, Math.round((totalSaved / totalTarget) * 100))
          : 0,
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
      void invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menghapus target.');
    }
  };

  return (
    <div className="space-y-4">
      {/* "Build Your Future" Luxury Hero Banner Card */}
      <section className="relative rounded-[30px] overflow-hidden border border-white/80 shadow-[0_24px_48px_-16px_rgb(var(--rf-800)/0.4)]">
        <img
          src="/assets/goals-banner.svg"
          alt="Build Your Future"
          className="w-full h-44 object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/88 via-sky-950/65 to-sky-900/25 p-5 flex flex-col justify-between text-white">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-0.5 rounded-full bg-white/18 backdrop-blur-md border border-white/25 text-[9.5px] font-extrabold uppercase tracking-[0.12em]">
                <BrandMark size={14} />
                <span>Savings Portfolio</span>
              </span>
              <h2 className="text-xl font-bold tracking-tight leading-tight">
                Build Your Future
              </h2>
              <p className="text-[11px] text-white/85 font-medium">
                Terkumpul <strong className="font-mono">{formatCompactIDR(summary.totalSaved, hideBalance)}</strong> &bull; Kurang{' '}
                <strong className="font-mono">{formatCompactIDR(summary.totalShortage, hideBalance)}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingGoal(null);
                setGoalFormOpen(true);
              }}
              className="h-9 px-3.5 rounded-full bg-white hover:bg-sky-50 text-sky-700 font-extrabold text-xs flex items-center gap-1 shadow-md shrink-0 transition-colors cursor-pointer"
            >
              <Plus size={14} /> Target
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px] font-extrabold">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md border border-white/20">
                {summary.completedCount}/{goals.length} Target Tercapai
              </span>
              <span className="font-mono tabular-nums text-white/95">
                {summary.overallPct}% Total
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden p-0.5 backdrop-blur-sm">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{ width: `${summary.overallPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Segmented Filter Tabs */}
      <div className="finora-card rounded-2xl p-1 grid grid-cols-3 gap-1">
        {(
          [
            { id: 'active', label: 'Aktif' },
            { id: 'completed', label: 'Tercapai' },
            { id: 'all', label: 'Semua' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setGoalTab(t.id)}
            className={`h-8 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              goalTab === t.id
                ? 'finora-cta-btn text-white'
                : 'text-slate-600 hover:text-slate-900'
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
                <article className="finora-card rounded-[26px] p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-full ring-2 ring-white flex items-center justify-center text-white shrink-0 shadow-md"
                      style={{ backgroundColor: goal.color || '#0284c7' }}
                    >
                      <Target size={19} />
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
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 truncate mt-0.5">
                        {formatCompactIDR(goal.current_amount, hideBalance)} /{' '}
                        {formatCompactIDR(goal.target_amount, hideBalance)}
                        {goal.wallet_id ? ` • ${walletMap.get(goal.wallet_id) || ''}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-[11px] font-extrabold font-mono tabular-nums text-sky-700">
                      {m.progressPct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGoal(goal);
                        setGoalFormOpen(true);
                      }}
                      className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 hover:bg-sky-50 hover:text-sky-600 flex items-center justify-center transition-colors cursor-pointer"
                      title="Edit Target"
                    >
                      <Pencil size={12} />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${m.progressPct}%`,
                      backgroundColor: m.isCompleted ? '#10b981' : goal.color || '#0284c7',
                    }}
                  />
                </div>

                {/* Tracking Kekurangan */}
                <div className="finora-soft-box rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                  <span className="font-bold text-slate-600">
                    {m.isCompleted
                      ? '🎉 Target tercapai!'
                      : `Kurang ${formatIDR(m.shortageAmount, hideBalance)} lagi`}
                  </span>
                  {goal.target_date && !m.isCompleted && (
                    <span className="inline-flex items-center gap-1 text-sky-700 font-extrabold">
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
                    className="finora-cta-btn h-10 rounded-full text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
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
                    className="h-10 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer"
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
