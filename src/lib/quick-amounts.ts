export const DEFAULT_QUICK_AMOUNTS = [10_000, 25_000, 50_000, 100_000, 250_000];
export const MAX_QUICK_AMOUNTS = 8;

export function quickAmountsStorageKey(userId?: string | null): string {
  return userId
    ? `rakha_finance_quick_amounts_${userId}`
    : 'rakha_finance_quick_amounts_default';
}

export function normalizeQuickAmounts(amounts: number[]): number[] {
  const unique = Array.from(
    new Set(
      amounts
        .map((n) => Math.round(Number(n) || 0))
        .filter((n) => n > 0 && n <= 100_000_000)
    )
  ).sort((a, b) => a - b);

  return unique.slice(0, MAX_QUICK_AMOUNTS);
}

export function readQuickAmounts(userId?: string | null): number[] {
  try {
    const raw = localStorage.getItem(quickAmountsStorageKey(userId));
    if (!raw) return [...DEFAULT_QUICK_AMOUNTS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_QUICK_AMOUNTS];
    const normalized = normalizeQuickAmounts(parsed);
    return normalized.length > 0 ? normalized : [...DEFAULT_QUICK_AMOUNTS];
  } catch {
    return [...DEFAULT_QUICK_AMOUNTS];
  }
}

export function saveQuickAmounts(
  userId: string | null | undefined,
  amounts: number[]
): number[] {
  const normalized = normalizeQuickAmounts(amounts);
  const next = normalized.length > 0 ? normalized : [...DEFAULT_QUICK_AMOUNTS];
  try {
    localStorage.setItem(quickAmountsStorageKey(userId), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function formatQuickAmountLabel(amount: number): string {
  const val = Math.round(Math.abs(amount));
  if (val >= 1_000_000) {
    const jt = val / 1_000_000;
    const label = Number.isInteger(jt) ? String(jt) : jt.toFixed(1).replace('.', ',');
    return `+${label}jt`;
  }
  if (val >= 1_000) {
    const rb = val / 1_000;
    const label = Number.isInteger(rb) ? String(rb) : rb.toFixed(1).replace('.', ',');
    return `+${label}rb`;
  }
  return `+${val}`;
}
