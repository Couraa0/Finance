export function isValidPinFormat(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

export function generateSalt(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const payload = encoder.encode(`${salt}:${pin}:rakha-finance-v1`);
  const digest = await crypto.subtle.digest('SHA-256', payload);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPin(
  candidatePin: string,
  expectedHash: string,
  salt: string
): Promise<boolean> {
  if (!isValidPinFormat(candidatePin) || !expectedHash || !salt) return false;
  const computed = await hashPin(candidatePin, salt);
  if (computed.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i += 1) {
    diff |= computed.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

export function getPinCooldownSeconds(failedAttempts: number): number {
  if (failedAttempts <= 2) return 0;
  if (failedAttempts === 3) return 30;
  if (failedAttempts === 4) return 60;
  return 24 * 60 * 60;
}

export function formatPinCooldown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  if (safe <= 60) {
    return `${safe} detik`;
  }
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} jam`);
  if (minutes > 0) parts.push(`${minutes} menit`);
  if (seconds > 0) parts.push(`${seconds} detik`);
  return parts.join(' ');
}

/**
 * Durasi cooldown tunggu (dalam detik) berdasarkan jumlah salah input PIN berturut-turut:
 * 1. Salah 1x: 0 detik
 * 2. Salah 2x: 0 detik
 * 3. Salah 3x: 30 detik
 * 4. Salah 4x: 60 detik
 * 5. Salah 5x - dst: 24 jam (86.400 detik)
 */
export function getPinCooldownSeconds(failedAttempts: number): number {
  if (failedAttempts <= 2) return 0;
  if (failedAttempts === 3) return 30;
  if (failedAttempts === 4) return 60;
  return 24 * 60 * 60;
}

/**
 * Format sisa waktu cooldown ke Bahasa Indonesia yang ringkas & mudah dibaca
 * (mis. "30 detik", "60 detik", "24 jam", "23 jam 59 menit 59 detik").
 */
export function formatPinCooldown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  if (safe <= 60) {
    return `${safe} detik`;
  }
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} jam`);
  if (minutes > 0) parts.push(`${minutes} menit`);
  if (seconds > 0) parts.push(`${seconds} detik`);
  return parts.join(' ');
}
