import { describe, expect, it } from 'vitest';
import { calculateGoalProgress } from '@/lib/savings';

describe('Savings Goal Shortage & Pace Tracking', () => {
  it('computes shortage amount, progress percentage, and pace before deadline', () => {
    const metrics = calculateGoalProgress(
      {
        target_amount: 10_000_000,
        current_amount: 2_500_000,
        target_date: '2026-07-01',
      },
      new Date('2026-04-02T00:00:00') // 90 days before deadline
    );

    expect(metrics.shortageAmount).toBe(7_500_000);
    expect(metrics.progressPct).toBe(25);
    expect(metrics.isCompleted).toBe(false);
    expect(metrics.daysRemaining).toBe(90);
    expect(metrics.requiredPerMonth).toBe(2_500_000);
    expect(metrics.requiredPerDay).toBeGreaterThan(0);
  });

  it('marks goal completed with 0 shortage when current reaches target', () => {
    const metrics = calculateGoalProgress({
      target_amount: 5_000_000,
      current_amount: 6_000_000,
      target_date: null,
    });

    expect(metrics.shortageAmount).toBe(0);
    expect(metrics.progressPct).toBe(100);
    expect(metrics.isCompleted).toBe(true);
  });
});
