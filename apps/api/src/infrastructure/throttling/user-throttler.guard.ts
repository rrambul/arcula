import { Injectable } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import { createHash } from "crypto";

/**
 * Rate-limits per caller rather than per IP. Behind Railway's edge every
 * request shares a handful of proxy IPs, so IP-keyed buckets would let one
 * noisy user throttle everyone (or, with `trust proxy` misconfigured, let a
 * client pick its own bucket via X-Forwarded-For).
 *
 * The tracker is `u:<sha256(bearer token)>` when an Authorization header is
 * present and `ip:<req.ip>` otherwise. Hashing keeps raw tokens out of the
 * storage map and out of any log line that prints a key.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(req: Record<string, unknown>): Promise<string> {
    const token = extractBearer(authorizationHeader(req.headers));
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

function extractBearer(header: unknown): string | null {
  if (typeof header !== "string") return null;
  const [type, token] = header.split(" ");
  return type === "Bearer" && token ? token : null;
}
