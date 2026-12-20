import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

/** HS256 is only as strong as its key: 32 bytes is the floor RFC 7518 sets for it. */
export const MIN_SECRET_BYTES = 32;
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_DAYS = 30;
export const DEFAULT_APP_URL = "http://localhost:3000";

/**
 * Reads `AUTH_SECRET`. The API refuses to start without a strong one: a missing
 * or short secret would let anyone forge an access token.
 */
export function parseAuthSecret(raw: string | undefined): Buffer {
  const secret = Buffer.from(raw?.trim() ?? "", "utf8");
  if (secret.length < MIN_SECRET_BYTES) {
    throw new Error(
      `AUTH_SECRET must be at least ${MIN_SECRET_BYTES} bytes. Generate one with: openssl rand -hex 32`,
    );
  }
  return secret;
}

/** `APP_URL` without a trailing slash: the origin people open the app at. */
export function parseAppUrl(raw: string | undefined): string {
  const value = raw?.trim() || DEFAULT_APP_URL;
  const url = new URL(value);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("APP_URL must start with http:// or https://");
  }
  return value.replace(/\/+$/, "");
}

@Injectable()
export class AuthConfig {
  readonly secret: Buffer;
  readonly appUrl: string;
  /**
   * Secure cookies need HTTPS. Browsers drop a Secure cookie set over plain
   * HTTP (except on localhost), so the flag follows APP_URL.
   */
  readonly secureCookies: boolean;
  readonly accessTokenTtlSeconds = ACCESS_TOKEN_TTL_SECONDS;
  readonly refreshTokenTtlMs = REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

  constructor(config: ConfigService) {
    this.secret = parseAuthSecret(config.get<string>("AUTH_SECRET"));
    this.appUrl = parseAppUrl(config.get<string>("APP_URL"));
    this.secureCookies = new URL(this.appUrl).protocol === "https:";
  }
}
