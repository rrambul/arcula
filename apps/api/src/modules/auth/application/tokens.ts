import { createHash, randomBytes } from "node:crypto";

/** A random token for a cookie or a link: 32 bytes, URL-safe. */
export function newOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * What the database stores in place of a token. The tokens are random, so a
 * plain SHA-256 is enough: there is nothing to guess, and a leaked table holds
 * no usable token.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
