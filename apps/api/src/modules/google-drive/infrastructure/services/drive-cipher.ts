import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  decryptAesGcm,
  encryptAesGcm,
  parseAes256Key,
} from "../../../../infrastructure/crypto/aes-gcm";
import type { IDriveSecrets } from "../../domain/services/drive-secrets.interface";

/** How long a user has to finish Google's consent screen. */
export const OAUTH_STATE_TTL_MS = 15 * 60_000;

/**
 * The secrets of the Drive sync, all under GOOGLE_TOKEN_ENCRYPTION_KEY:
 * refresh tokens at rest, and the OAuth `state` that ties Google's redirect
 * back to the user who started it.
 */
@Injectable()
export class DriveCipher implements IDriveSecrets {
  private readonly key: Buffer | null;

  constructor(config: ConfigService) {
    // Throws on a malformed key: failing to boot beats storing tokens in a
    // form nobody can decrypt later.
    this.key = parseAes256Key(
      config.get<string>("GOOGLE_TOKEN_ENCRYPTION_KEY"),
      "GOOGLE_TOKEN_ENCRYPTION_KEY",
    );
  }

  isConfigured(): boolean {
    return this.key !== null;
  }

  encryptToken(token: string): string {
    return encryptAesGcm(Buffer.from(token, "utf8"), this.requireKey()).toString("base64");
  }

  decryptToken(stored: string): string {
    return decryptAesGcm(Buffer.from(stored, "base64"), this.requireKey()).toString("utf8");
  }

  /**
   * An opaque `state` for the consent URL. It is encrypted and authenticated,
   * so nobody can forge one for another user or stretch its expiry.
   */
  createState(userId: string, now: Date): string {
    const payload = JSON.stringify({ u: userId, e: now.getTime() + OAUTH_STATE_TTL_MS });
    return encryptAesGcm(Buffer.from(payload, "utf8"), this.requireKey()).toString("base64url");
  }

  /**
   * True only for a state this server made for `userId` that has not expired.
   * This is what stops a link that finishes someone else's consent (their
   * code, their state) from connecting their Google account to this user.
   */
  verifyState(state: string, userId: string, now: Date): boolean {
    try {
      const plain = decryptAesGcm(Buffer.from(state, "base64url"), this.requireKey());
      const { u, e } = JSON.parse(plain.toString("utf8")) as { u?: unknown; e?: unknown };
      return u === userId && typeof e === "number" && e > now.getTime();
    } catch {
      return false;
    }
  }

  private requireKey(): Buffer {
    if (!this.key) throw new Error("GOOGLE_TOKEN_ENCRYPTION_KEY is not set");
    return this.key;
  }
}
