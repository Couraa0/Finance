import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QUICK_AMOUNTS,
  formatQuickAmountLabel,
  normalizeQuickAmounts,
} from '@/lib/quick-amounts';

describe('quick-amounts helpers', () => {
  it('normalizes, deduplicates, sorts, and caps shortcuts', () => {
    const res = normalizeQuickAmounts([50000, -100, 0, 10000, 50000, 25000, 5000, 15000, 75000, 100000, 200000, 500000]);
    expect(res).toEqual([5000, 10000, 15000, 25000, 50000, 75000, 100000, 200000]);
    expect(DEFAULT_QUICK_AMOUNTS.length).toBe(5);
  });

  it('formats labels cleanly in Indonesian shorthand', () => {
    expect(formatQuickAmountLabel(10_000)).toBe('+10rb');
    expect(formatQuickAmountLabel(25_000)).toBe('+25rb');
    expect(formatQuickAmountLabel(1_000_000)).toBe('+1jt');
    expect(formatQuickAmountLabel(1_500_000)).toBe('+1,5jt');
    expect(formatQuickAmountLabel(500)).toBe('+500');
  });
});
