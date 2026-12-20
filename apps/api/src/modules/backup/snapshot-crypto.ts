import { decryptAesGcm, encryptAesGcm, parseAes256Key } from "../../infrastructure/crypto/aes-gcm";

/**
 * Optional at-rest encryption for DB snapshots (AES-256-GCM, see
 * `infrastructure/crypto/aes-gcm.ts`).
 *
 * File layout of a `.json.gz.enc` body, all concatenated:
 *
 *   iv (12 bytes) || authTag (16 bytes) || ciphertext (gzip bytes, encrypted)
 *
 * The key comes from `BACKUP_ENCRYPTION_KEY`: 32 bytes, as 64 hex characters
 * or standard base64. The same variable decrypts on restore.
 */

export const PLAIN_SNAPSHOT_EXTENSION = ".json.gz";
export const ENCRYPTED_SNAPSHOT_EXTENSION = ".json.gz.enc";

/** True for both plain and encrypted snapshot file names. */
export function isSnapshotName(name: string): boolean {
  return name.endsWith(PLAIN_SNAPSHOT_EXTENSION) || name.endsWith(ENCRYPTED_SNAPSHOT_EXTENSION);
}

/**
 * Parses `BACKUP_ENCRYPTION_KEY`. Returns null when unset/blank (snapshots stay
 * plaintext) and throws when set but not a 32-byte hex/base64 value — a typo
 * must never silently fall back to plaintext.
 */
export function parseEncryptionKey(raw: string | undefined | null): Buffer | null {
  return parseAes256Key(raw, "BACKUP_ENCRYPTION_KEY");
}

export function encryptSnapshot(plain: Buffer, key: Buffer): Buffer {
  return encryptAesGcm(plain, key);
}

export function decryptSnapshot(payload: Buffer, key: Buffer): Buffer {
  return decryptAesGcm(payload, key);
}
