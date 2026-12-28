import { describe, expect, it } from 'vitest';
import {
  formatPinCooldown,
  generateSalt,
  getPinCooldownSeconds,
  hashPin,
  isValidPinFormat,
  verifyPin,
} from '@/lib/crypto';

describe('PIN Cryptography (SHA-256 + Salt)', () => {
  it('validates 6-digit numeric format strictly', () => {
    expect(isValidPinFormat('200505')).toBe(true);
    expect(isValidPinFormat('12345')).toBe(false);
    expect(isValidPinFormat('12345a')).toBe(false);
  });

  it('verifies matching PIN with its salt and rejects wrong PIN', async () => {
    const salt = generateSalt();
    const hash = await hashPin('240899', salt);

    expect(hash).toHaveLength(64);
    await expect(verifyPin('240899', hash, salt)).resolves.toBe(true);
    await expect(verifyPin('000000', hash, salt)).resolves.toBe(false);
  });
});

describe('PIN Progressive Cooldown Policy', () => {
  it('returns exact cooldown duration per failed attempt tier', () => {
    expect(getPinCooldownSeconds(0)).toBe(0);
    expect(getPinCooldownSeconds(1)).toBe(0); // 1. Salah 1x: 0 Detik
    expect(getPinCooldownSeconds(2)).toBe(0); // 2. Salah 2x: 0 Detik
    expect(getPinCooldownSeconds(3)).toBe(30); // 3. Salah 3x: 30 Detik
    expect(getPinCooldownSeconds(4)).toBe(60); // 4. Salah 4x: 60 Detik
    expect(getPinCooldownSeconds(5)).toBe(24 * 60 * 60); // 5. Salah 5x: 24 jam
    expect(getPinCooldownSeconds(6)).toBe(24 * 60 * 60); // Salah 6x - dst: 24 jam
    expect(getPinCooldownSeconds(10)).toBe(24 * 60 * 60);
  });

  it('formats remaining cooldown seconds into readable Indonesian text', () => {
    expect(formatPinCooldown(30)).toBe('30 detik');
    expect(formatPinCooldown(60)).toBe('60 detik');
    expect(formatPinCooldown(90)).toBe('1 menit 30 detik');
    expect(formatPinCooldown(3600)).toBe('1 jam');
    expect(formatPinCooldown(86400)).toBe('24 jam');
    expect(formatPinCooldown(86399)).toBe('23 jam 59 menit 59 detik');
  });
});
