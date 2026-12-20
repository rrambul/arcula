import { Injectable } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import { createHash } from "crypto";

/**
 * Rate-limits per caller rather than per IP. Behind a reverse proxy every
 * request can share one address, so IP-keyed buckets would let one noisy user
 * throttle everyone in the household.
 *
 * The tracker is `u:<sha256(bearer token)>` once the auth guard (which runs
 * first) accepted the token and set `req.userId`, and `ip:<req.ip>` otherwise.
 * A request that is not authenticated, such as a login attempt, always counts
 * against its IP: a made-up bearer header must not buy a fresh bucket. Hashing
 * keeps raw tokens out of the storage map and out of any log line that prints
 * a key.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(req: Record<string, unknown>): Promise<string> {
    const token =
      typeof req.userId === "string" ? extractBearer(authorizationHeader(req.headers)) : null;
    if (token) {
      return Promise.resolve(`u:${createHash("sha256").update(token).digest("hex")}`);
    }
    return Promise.resolve(`ip:${typeof req.ip === "string" ? req.ip : "unknown"}`);
  }
}

function authorizationHeader(headers: unknown): unknown {
  return typeof headers === "object" && headers !== null && "authorization" in headers
    ? headers.authorization
    : undefined;
}

/** Same rule as the auth guard: the scheme is case-insensitive (RFC 7235). */
function extractBearer(header: unknown): string | null {
  if (typeof header !== "string") return null;
  return /^Bearer +(\S+) *$/i.exec(header)?.[1] ?? null;
}
