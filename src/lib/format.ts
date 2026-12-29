const IDR_FORMATTER = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatIDR(amount: number, masked = false): string {
  if (masked) return 'Rp •••••••';
  const val = Number.isFinite(amount) ? Math.round(amount) : 0;
  return IDR_FORMATTER.format(val);
}

/**
 * Format akuntansi IDR: angka positif tampil `Rp 1.500.000`,
 * angka negatif tampil `(Rp 1.500.000)`.
 */
export function formatAccountingIDR(amount: number, masked = false): string {
  if (masked) return 'Rp •••••••';
  const val = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (val < 0) {
    return `(${IDR_FORMATTER.format(Math.abs(val))})`;
  }
  return IDR_FORMATTER.format(val);
}

export function formatCompactIDR(amount: number, masked = false): string {
  if (masked) return 'Rp •••';
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${sign}Rp ${Math.round(abs / 1_000)}rb`;
  return formatIDR(amount);
}

export function parseNumericInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

export function getMonthKey(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

export function formatDateID(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeID(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toLocalDateTimeInputValue(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}T${pad(
    safe.getHours()
  )}:${pad(safe.getMinutes())}`;
}

export type TimeGreetingID = 'Pagi' | 'Siang' | 'Sore' | 'Malam';

/**
 * Mengembalikan keterangan waktu sapaan otomatis sesuai jam perangkat pengguna:
 * - 04:00–10:59 -> Pagi
 * - 11:00–14:59 -> Siang
 * - 15:00–17:59 -> Sore
 * - 18:00–03:59 -> Malam
 */
export function getTimeGreetingID(date: Date = new Date()): TimeGreetingID {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return 'Pagi';
  if (hour >= 11 && hour < 15) return 'Siang';
  if (hour >= 15 && hour < 18) return 'Sore';
  return 'Malam';
}
