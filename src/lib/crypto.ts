/**
 * Utility keamanan PIN 6-digit memakai Web Crypto API (SHA-256 + Salt).
 * PIN tidak pernah disimpan sebagai plain text di database maupun localStorage.
 */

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
