import { describe, expect, it } from 'vitest';
import { generateSalt, hashPin, isValidPinFormat, verifyPin } from '@/lib/crypto';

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
