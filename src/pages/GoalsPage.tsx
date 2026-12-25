import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Pencil,
  Plus,
  Target,
} from 'lucide-react';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { formatDateID, formatIDR } from '@/lib/format';
import { calculateGoalProgress } from '@/lib/savings';
import type { ContributionType, FinanceSavingsGoal } from '@/types/finance';
import { GoalContributionModal, GoalFormModal } from '@/components/goals/GoalModals';

export function GoalsPage() {
  const { hideBalance } = useFinanceAuth();
  const { goals, contributions, wallets, invalidateAll } = useFinanceData();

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

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);

  return (
    <div className="space-y-4">
      {/* Top Goals Summary Card */}
      <section className="rounded-3xl bg-gradient-to-br from-sky-500 to-sky-700 text-white p-5 shadow-lg shadow-sky-600/20 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-sky-100">Total Tabungan Target</p>
            <p className="text-2xl font-extrabold font-mono mt-0.5">
              {formatIDR(summary.totalSaved, hideBalance)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setGoalFormOpen(true);
            }}
            className="h-9 px-3.5 rounded-xl bg-white text-sky-700 font-bold text-xs flex items-center gap-1 shadow-sm"
          >
            <Plus size={15} /> Target Baru
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl bg-white/15 px-3 py-2">
            <span className="text-sky-100 text-[11px] block">Masih Dibutuhkan</span>
            <strong className="font-mono text-sm">
              {formatIDR(summary.totalShortage, hideBalance)}
            </strong>
          </div>
          <div className="rounded-2xl bg-white/15 px-3 py-2">
            <span className="text-sky-100 text-[11px] block">Target Tercapai</span>
            <strong className="text-sm">
              {summary.completedCount} / {goals.length} Target
            </strong>
          </div>
        </div>
      </section>

      {/* Goals Cards */}
      {goals.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-6 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-50 dark:bg-slate-800 text-sky-600 flex items-center justify-center">
            <Target size={24} />
          </div>
          <p className="text-xs text-slate-500">
            Buat target tabungan untuk melacak progres dan mengetahui kurang berapa lagi untuk menyelesaikannya.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setGoalFormOpen(true);
            }}
            className="h-10 px-4 rounded-xl bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus size={15} /> Buat Target Tabungan
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {goals.map((goal) => {
            const m = calculateGoalProgress(goal);
            const recentContribs = contributions
              .filter((c) => c.goal_id === goal.id)
              .slice(0, 3);

            return (
              <article
                key={goal.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        {goal.title}
                      </h3>
                      {m.isCompleted && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 text-[10px] font-bold">
                          <CheckCircle2 size={11} /> Selesai
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {goal.wallet_id ? `Dompet: ${walletMap.get(goal.wallet_id) || '-'} • ` : ''}
                      Target: {formatIDR(goal.target_amount, hideBalance)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGoal(goal);
                      setGoalFormOpen(true);
                    }}
                    className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-slate-800 text-slate-500 hover:text-sky-600 flex items-center justify-center shrink-0"
                    title="Edit Target"
                  >
                    <Pencil size={14} />
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-200 font-mono">
                      {formatIDR(goal.current_amount, hideBalance)}
                    </span>
                    <span className="font-extrabold text-sky-600 dark:text-sky-400">
                      {m.progressPct}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-sky-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${m.progressPct}%`,
                        backgroundColor: m.isCompleted ? '#10b981' : goal.color || '#0284c7',
                      }}
                    />
                  </div>
                </div>

                {/* Tracking Kekurangan & Pace Rekomendasi */}
                <div className="rounded-xl bg-sky-50/70 dark:bg-slate-800/70 border border-sky-200/70 dark:border-slate-700 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300 font-semibold">
                      Kekurangan untuk selesai:
                    </span>
                    <strong
                      className={`font-mono ${
                        m.isCompleted ? 'text-emerald-600' : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {m.isCompleted ? 'Rp 0 (Tercapai!)' : formatIDR(m.shortageAmount, hideBalance)}
                    </strong>
                  </div>

                  {goal.target_date && !m.isCompleted && (
                    <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-sky-200/60 dark:border-slate-700 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={12} />
                        {m.isOverdue
                          ? `Lewat deadline (${formatDateID(goal.target_date)})`
                          : `${m.daysRemaining} hari lagi (${formatDateID(goal.target_date)})`}
                      </span>
                      {m.requiredPerMonth !== null && (
                        <span className="font-bold text-sky-700 dark:text-sky-300">
                          Butuh {formatIDR(m.requiredPerMonth, hideBalance)}/bln (
                          {formatIDR(m.requiredPerWeek || 0, hideBalance)}/mgg)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setContribGoal(goal);
                      setContribMode('deposit');
                    }}
                    className="h-9 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <ArrowDownLeft size={14} /> + Setor Dana
                  </button>
                  <button
                    type="button"
                    disabled={goal.current_amount <= 0}
                    onClick={() => {
                      setContribGoal(goal);
                      setContribMode('withdraw');
                    }}
                    className="h-9 rounded-xl bg-sky-50 dark:bg-slate-800 hover:bg-sky-100 text-slate-700 dark:text-slate-200 border border-sky-200 dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <ArrowUpRight size={14} /> Tarik Dana
                  </button>
                </div>

                {recentContribs.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Riwayat Setoran Terakhir
                    </p>
                    {recentContribs.map((c) => (
                      <div key={c.id} className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="truncate">
                          {c.notes || (c.type === 'deposit' ? 'Setoran' : 'Penarikan')} •{' '}
                          {formatDateID(c.occurred_at)}
                        </span>
                        <span
                          className={`font-mono font-bold shrink-0 ${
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
