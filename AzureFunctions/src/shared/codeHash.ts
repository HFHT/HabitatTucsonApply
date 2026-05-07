import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Returns the HMAC-SHA256 hash of a verification code, salted with a
 * deployment-specific pepper. Storing the hash (not the raw code) limits
 * exposure if the database is ever leaked.
 *
 * @param {string} code - The plaintext 6-digit code.
 * @returns {string} A hex-encoded HMAC.
 */
export function hashCode(code: string): string {
  const pepper = process.env.SecretKey ?? 'dev-pepper-change-me';
  return createHmac('sha256', pepper).update(code).digest('hex');
}

/**
 * Constant-time comparison of two code hashes to mitigate timing attacks.
 *
 * @param {string} a - First hash.
 * @param {string} b - Second hash.
 * @returns {boolean} True when the hashes match.
 */
export function safeEqualHash(a: string, b: string): boolean {
  const bufferA = Buffer.from(a, 'hex');
  const bufferB = Buffer.from(b, 'hex');
  if (bufferA.length !== bufferB.length) return false;
  return timingSafeEqual(bufferA, bufferB);
}