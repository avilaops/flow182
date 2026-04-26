import 'server-only';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

/**
 * AES-256-GCM symmetric encryption for at-rest secrets (OAuth tokens, API keys).
 *
 * Key derivation: SHA-256 of process.env.JWT_SECRET. We piggyback on JWT_SECRET
 * because it already has the production-strength check in src/lib/auth.ts.
 * For higher assurance, set ENCRYPTION_KEY explicitly (32 bytes hex/base64).
 *
 * Format: base64( iv (12) | tag (16) | ciphertext )
 */

const ALGO = 'aes-256-gcm';
const IV_LEN = 12;
const TAG_LEN = 16;

function getKey(): Buffer {
  const explicit = process.env.ENCRYPTION_KEY;
  if (explicit) {
    // accept hex (64 chars) or base64 (44 chars)
    if (/^[0-9a-fA-F]{64}$/.test(explicit)) return Buffer.from(explicit, 'hex');
    const b = Buffer.from(explicit, 'base64');
    if (b.length === 32) return b;
    throw new Error('ENCRYPTION_KEY must be 32 bytes (hex or base64).');
  }
  const seed = process.env.JWT_SECRET;
  if (!seed || seed.length < 16) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('ENCRYPTION_KEY or JWT_SECRET (>=16 chars) required in production.');
    }
    return createHash('sha256').update('flow182-dev-secret-change-me').digest();
  }
  return createHash('sha256').update(seed).digest();
}

export function encrypt(plain: string): string {
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64');
}

export function decrypt(payload: string): string {
  const buf = Buffer.from(payload, 'base64');
  if (buf.length < IV_LEN + TAG_LEN + 1) throw new Error('Invalid ciphertext.');
  const iv = buf.subarray(0, IV_LEN);
  const tag = buf.subarray(IV_LEN, IV_LEN + TAG_LEN);
  const enc = buf.subarray(IV_LEN + TAG_LEN);
  const decipher = createDecipheriv(ALGO, getKey(), iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([decipher.update(enc), decipher.final()]);
  return dec.toString('utf8');
}
