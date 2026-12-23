import type { AuthSession, AuthUser } from "@arcula/shared-types";
import { toApiError } from "@/lib/api-error";
import { clearDataCache } from "@/lib/pwa/data-cache";
import { retryAfterMs } from "@/lib/retry-after";

/**
 * The browser side of a session. The access token lives only in this module's
 * memory: JavaScript on the page never sees the refresh token, which travels
 * in an httpOnly cookie, and a reload gets a fresh access token from it.
 */

/** Refresh this long before the access token expires, so a request never races the expiry. */
const EXPIRY_MARGIN_MS = 30_000;
const LOCK_NAME = "arcula-auth-refresh";
const CHANNEL_NAME = "arcula-auth";

let accessToken: string | null = null;
let expiresAt = 0;
let currentUser: AuthUser | null = null;
/** Set once a refresh has answered, so "no user" can mean "signed out" and not "not asked yet". */
let known = false;
let inFlight: Promise<AuthSession | null> | null = null;
/** The last refresh that gave up, kept for a short while: see `refreshSession`. */
let failure: { error: Error; until: number } | null = null;
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function notify(): void {
  for (const listener of listeners) listener();
}

function broadcast(): BroadcastChannel | null {
  if (channel || typeof BroadcastChannel === "undefined") return channel;
  channel = new BroadcastChannel(CHANNEL_NAME);
  // Another tab signed out: this tab's token belongs to the same session, so drop it too.
  channel.onmessage = (event: MessageEvent) => {
    if (event.data === "signed-out") forget();
  };
  return channel;
}

function forget(): void {
  const hadUser = currentUser !== null;
  accessToken = null;
  expiresAt = 0;
  currentUser = null;
  known = true;
  if (hadUser) notify();
}

/** Keeps a session the API just answered (setup, sign-up, login or refresh). */
export function setSession(session: AuthSession): void {
  failure = null;
  accessToken = session.accessToken;
  expiresAt = Date.now() + session.expiresIn * 1000;
  currentUser = session.user;
  known = true;
  broadcast();
  notify();
}

/** Forgets the session here and in every other tab of this browser. */
export function clearSession(): void {
  forget();
  broadcast()?.postMessage("signed-out");
}

export function getUser(): AuthUser | null {
  return currentUser;
}

/** False until the first refresh answered: the user may still turn out to be signed in. */
export function isSessionKnown(): boolean {
  return known;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The waits before each retry of a refresh that failed without an answer about
 * the session: a 5xx (a busy or restarting server), a network error, or a race
 * with another request. A `Retry-After` from the server makes a wait longer,
 * never shorter.
 */
const RETRY_DELAYS_MS = [500, 1_500, 3_000];

/**
 * No retry starts later than this after the first attempt, whatever the waits
 * add up to. It stays inside the server's 10-second grace for a token sent
 * twice, so a retry of a token that was rotated after all (its answer lost) is
 * refused as a race rather than taken for theft. That retry still cannot get
 * the lost cookie back; the browser signs in again later.
 */
const RETRY_BUDGET_MS = 7_000;

/**
 * One refresh request gives up after this, so the lock it holds (shared by
 * every caller and every tab) is never held for good. Keep it clearly above
 * the API's `REFRESH_DEADLINE_MS` (12 seconds, in
 * apps/api/src/modules/auth/application/commands/refresh-session.use-case.ts),
 * after which the server rolls a rotation back and answers 503. A rotation
 * that committed after the browser gave up would revoke the cookie it still
 * holds, and its next refresh would look like theft. The gap covers the
 * network, the time the request waits on the server before it starts, and
 * the commit.
 */
const REFRESH_TIMEOUT_MS = 20_000;

/**
 * After a refresh gives up, callers in this window get the same failure and no
 * new request is sent: React Query's retries and the API client's
 * refresh-after-401 would otherwise each start a new round against a server
 * that is already struggling. A longer `Retry-After` from the server wins, up
 * to `MAX_COOLDOWN_MS`.
 */
const FAILURE_COOLDOWN_MS = 10_000;
const MAX_COOLDOWN_MS = 60_000;

/** The 401 `code` of a refresh that lost a race: the browser already holds the newer cookie. */
const REFRESH_RACE = "REFRESH_RACE";

/**
 * - done: the server answered about the session (a new one, or signed out)
 * - retry: no answer about the session yet; worth asking again
 * - fail: a refusal that asking again at once would not change (e.g. a 429)
 */
type Attempt =
  | { kind: "done"; session: AuthSession | null }
  | { kind: "retry" | "fail"; error: Error; retryAfterMs: number };

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** A signal that aborts after `ms`; none in an older browser without `AbortSignal.timeout`. */
function timeoutSignal(ms: number): { signal?: AbortSignal } {
  return typeof AbortSignal.timeout === "function" ? { signal: AbortSignal.timeout(ms) } : {};
}

async function attemptRefresh(): Promise<Attempt> {
  let response: Response;
  try {
    response = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      ...timeoutSignal(REFRESH_TIMEOUT_MS),
    });
  } catch (error) {
    // Offline, the server dropped the connection, or it did not answer in
    // time: the cookie may still be good.
    const reason = error instanceof Error ? error : new Error("The refresh request failed");
    return { kind: "retry", error: reason, retryAfterMs: 0 };
  }
  const serverWait = retryAfterMs(response.headers.get("Retry-After"));
  if (response.status === 401) {
    const error = await toApiError(response);
    // Another request rotated this cookie a moment ago, and its answer set
    // the newer one: the session goes on, so ask again with that one.
    if (error.code === REFRESH_RACE) return { kind: "retry", error, retryAfterMs: serverWait };
    forget();
    // The session ended while the app was closed (expired, signed out from
    // another device, account disabled): drop the offline copy of its data too.
    await clearDataCache();
    return { kind: "done", session: null };
  }
  // The server failed (a 503 from a busy database). It kept the cookie and a
  // retry is safe, so this is never a sign-out. One case it cannot fix: if a
  // rotation did commit and only its answer was lost, the retry is refused as
  // a race and this browser keeps the old cookie until it signs in again.
  if (response.status >= 500) {
    return { kind: "retry", error: await toApiError(response), retryAfterMs: serverWait };
  }
  if (!response.ok) {
    return { kind: "fail", error: await toApiError(response), retryAfterMs: serverWait };
  }
  const session = (await response.json()) as AuthSession;
  setSession(session);
  return { kind: "done", session };
}

/**
 * One refresh, retried with a short backoff while the server is busy or out of
 * reach. Only a 401 that ends the session signs out; when the retries run out
 * the last error is thrown, the session is left as it was, and the failure is
 * kept for the cool-down.
 */
async function requestRefresh(): Promise<AuthSession | null> {
  const startedAt = Date.now();
  for (let retry = 0; ; retry++) {
    const attempt = await attemptRefresh();
    if (attempt.kind === "done") return attempt.session;
    const backoff = RETRY_DELAYS_MS[retry];
    const delay = backoff === undefined ? undefined : Math.max(backoff, attempt.retryAfterMs);
    if (
      attempt.kind === "fail" ||
      delay === undefined ||
      Date.now() - startedAt + delay > RETRY_BUDGET_MS
    ) {
      const cooldown = Math.min(
        MAX_COOLDOWN_MS,
        Math.max(FAILURE_COOLDOWN_MS, attempt.retryAfterMs),
      );
      failure = { error: attempt.error, until: Date.now() + cooldown };
      throw attempt.error;
    }
    await wait(delay);
  }
}

/**
 * Runs `work` while holding the same Web Lock as a refresh, so a sign-out
 * never overlaps a refresh in flight (which could leave a fresh cookie behind).
 */
export async function withRefreshLock<T>(work: () => Promise<T>): Promise<T> {
  const locks =
    typeof navigator !== "undefined"
      ? (navigator.locks as LockManager | null | undefined)
      : undefined;
  return locks ? locks.request(LOCK_NAME, work) : work();
}

/**
 * Trades the refresh cookie for a new access token. One at a time per tab
 * (callers share the request in flight) and across tabs (a Web Lock): each
 * refresh rotates the cookie, and two tabs sending the same cookie at once
 * would be refused as a replay. For a short while after a refresh gave up,
 * callers get its failure at once and nothing is sent.
 */
export function refreshSession(): Promise<AuthSession | null> {
  if (!inFlight && failure && Date.now() < failure.until) {
    return Promise.reject(failure.error);
  }
  inFlight ??= (async () => {
    try {
      // Web Locks exist only on secure origins (HTTPS or localhost); plain HTTP falls back.
      const locks =
        typeof navigator !== "undefined"
          ? (navigator.locks as LockManager | null | undefined)
          : undefined;
      if (locks) return await locks.request(LOCK_NAME, requestRefresh);
      return await requestRefresh();
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/** A valid access token, refreshed first when it is missing or about to expire. Null when signed out. */
export async function getAccessToken(): Promise<string | null> {
  if (accessToken && Date.now() < expiresAt - EXPIRY_MARGIN_MS) return accessToken;
  return (await refreshSession())?.accessToken ?? null;
}

/** Test-only: back to a fresh page load. */
export function resetSessionForTests(): void {
  accessToken = null;
  expiresAt = 0;
  currentUser = null;
  known = false;
  inFlight = null;
  failure = null;
  listeners.clear();
  channel?.close();
  channel = null;
}
