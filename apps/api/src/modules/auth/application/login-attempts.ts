import { Injectable } from "@nestjs/common";
import { BoundedTtlMap } from "../../../infrastructure/auth/bounded-ttl-map";

/** Failed sign-ins an account may have in one window before it is locked. */
export const MAX_FAILURES = 10;
/** The window failures are counted in, and how long a lock lasts (ms). */
export const FAILURE_WINDOW_MS = 15 * 60_000;
const MAX_TRACKED = 10_000;

interface Failures {
  count: number;
  lockedUntil: number;
  expiresAt: number;
}

/**
 * Counts failed sign-ins per account, whatever address they come from: the
 * per-address rate limit alone does not stop guesses spread over many
 * addresses. In memory, so a restart forgets; an install runs one API process.
 */
@Injectable()
export class LoginAttempts {
  private readonly failures = new BoundedTtlMap<Failures>(MAX_TRACKED);

  /** Milliseconds until the account may try again, or 0. */
  lockedFor(email: string, now = Date.now()): number {
    const entry = this.failures.get(email, now);
    return entry && entry.lockedUntil > now ? entry.lockedUntil - now : 0;
  }

  recordFailure(email: string, now = Date.now()): void {
    const entry = this.failures.get(email, now);
    const count = (entry?.count ?? 0) + 1;
    const lockedUntil = count >= MAX_FAILURES ? now + FAILURE_WINDOW_MS : 0;
    this.failures.set(
      email,
      {
        count,
        lockedUntil,
        expiresAt: Math.max(lockedUntil, entry?.expiresAt ?? now + FAILURE_WINDOW_MS),
      },
      now,
    );
  }

  recordSuccess(email: string): void {
    this.failures.delete(email);
  }
}
