import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

/**
 * AES-256-GCM for data the API keeps at rest: DB snapshots and Google OAuth
 * refresh tokens.
 *
 * Payload layout, all concatenated:
 *
 *   iv (12 bytes) || authTag (16 bytes) || ciphertext
 *
 * Keys are 32 bytes, configured as 64 hex characters or standard base64.
 */

const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * Parses a 32-byte key from an environment variable. Returns null when unset or
 * blank and throws when set but not a 32-byte hex/base64 value — a typo must
 * never silently fall back to plaintext.
 */
export function parseAes256Key(
  raw: string | undefined | null,
  variableName: string,
): Buffer | null {
  const value = raw?.trim();
  if (!value) return null;

  if (/^[0-9a-fA-F]{64}$/.test(value)) {
    return Buffer.from(value, "hex");
  }
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    const key = Buffer.from(value, "base64");
    if (key.length === KEY_BYTES) return key;
  }
  throw new Error(`${variableName} must be a 32-byte key encoded as 64 hex characters or base64`);
}

export function encryptAesGcm(plain: Buffer, key: Buffer): Buffer {
  assertKey(key);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
}

export function decryptAesGcm(payload: Buffer, key: Buffer): Buffer {
  assertKey(key);
  if (payload.length < IV_BYTES + TAG_BYTES) {
    throw new Error("Encrypted payload is too short to contain an IV and auth tag");
  }
  const iv = payload.subarray(0, IV_BYTES);
  const tag = payload.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const ciphertext = payload.subarray(IV_BYTES + TAG_BYTES);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function assertKey(key: Buffer): void {
  if (key.length !== KEY_BYTES) {
    throw new Error(`Encryption key must be ${KEY_BYTES} bytes, got ${key.length}`);
  }
}
