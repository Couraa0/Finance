import type { FinanceSavingsGoal } from '@/types/finance';

export interface SavingsGoalMetrics {
  progressPct: number;
  shortageAmount: number;
  isCompleted: boolean;
  daysRemaining: number | null;
  requiredPerDay: number | null;
  requiredPerWeek: number | null;
  requiredPerMonth: number | null;
  isOverdue: boolean;
}

export function calculateGoalProgress(
  goal: Pick<FinanceSavingsGoal, 'target_amount' | 'current_amount' | 'target_date'>,
  referenceDate: Date = new Date()
): SavingsGoalMetrics {
  const target = Math.max(1, Number(goal.target_amount) || 1);
  const current = Math.max(0, Number(goal.current_amount) || 0);
  const shortageAmount = Math.max(0, target - current);
  const progressPct = Math.min(100, Math.round((current / target) * 1000) / 10);
  const isCompleted = shortageAmount === 0;

  if (!goal.target_date) {
    return {
      progressPct,
      shortageAmount,
      isCompleted,
      daysRemaining: null,
      requiredPerDay: null,
      requiredPerWeek: null,
      requiredPerMonth: null,
      isOverdue: false,
    };
  }

  const refDay = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const targetDay = new Date(`${goal.target_date}T00:00:00`);

  if (Number.isNaN(targetDay.getTime())) {
    return {
      progressPct,
      shortageAmount,
      isCompleted,
      daysRemaining: null,
      requiredPerDay: null,
      requiredPerWeek: null,
      requiredPerMonth: null,
      isOverdue: false,
    };
  }

  const diffMs = targetDay.getTime() - refDay.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const isOverdue = !isCompleted && daysRemaining < 0;

  if (isCompleted) {
    return {
      progressPct: 100,
      shortageAmount: 0,
      isCompleted: true,
      daysRemaining: Math.max(0, daysRemaining),
      requiredPerDay: 0,
      requiredPerWeek: 0,
      requiredPerMonth: 0,
      isOverdue: false,
    };
  }

  const safeDays = Math.max(1, daysRemaining);
  const safeWeeks = Math.max(1, safeDays / 7);
  const safeMonths = Math.max(1, safeDays / 30);

  return {
    progressPct,
    shortageAmount,
    isCompleted: false,
    daysRemaining,
    requiredPerDay: Math.ceil(shortageAmount / safeDays),
    requiredPerWeek: Math.ceil(shortageAmount / safeWeeks),
    requiredPerMonth: Math.ceil(shortageAmount / safeMonths),
    isOverdue,
  };
}
