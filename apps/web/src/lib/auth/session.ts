import type { AuthSession, AuthUser } from "@arcula/shared-types";
import { toApiError } from "@/lib/api-error";
import { clearDataCache } from "@/lib/pwa/data-cache";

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
 * with another request. The waits add up to 5 s, inside the server's 10-second
 * grace for a token sent twice, so a quick retry of a token that was rotated
 * after all is refused as a race rather than taken for theft.
 */
const RETRY_DELAYS_MS = [500, 1_500, 3_000];

/** The 401 `code` of a refresh that lost a race: the browser already holds the newer cookie. */
const REFRESH_RACE = "REFRESH_RACE";

type Attempt = { kind: "done"; session: AuthSession | null } | { kind: "retry"; error: unknown };

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function attemptRefresh(): Promise<Attempt> {
  let response: Response;
  try {
    response = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" });
  } catch (error) {
    // Offline, or the server dropped the connection: the cookie may still be good.
    return { kind: "retry", error };
  }
  if (response.status === 401) {
    const error = await toApiError(response);
    // Another request rotated this cookie a moment ago, and its answer set
    // the newer one: the session goes on, so ask again with that one.
    if (error.code === REFRESH_RACE) return { kind: "retry", error };
    forget();
    // The session ended while the app was closed (expired, signed out from
    // another device, account disabled): drop the offline copy of its data too.
    await clearDataCache();
    return { kind: "done", session: null };
  }
  // The server failed (a 503 from a busy database): it changed nothing and
  // kept the cookie, so the session is still there. Never a sign-out.
  if (response.status >= 500) return { kind: "retry", error: await toApiError(response) };
  if (!response.ok) throw await toApiError(response);
  const session = (await response.json()) as AuthSession;
  setSession(session);
  return { kind: "done", session };
}

/**
 * One refresh, retried with a short backoff while the server is busy or out of
 * reach. Only a 401 that ends the session signs out; when the retries run out
 * the last error is thrown and the session is left as it was.
 */
async function requestRefresh(): Promise<AuthSession | null> {
  for (let retry = 0; ; retry++) {
    const attempt = await attemptRefresh();
    if (attempt.kind === "done") return attempt.session;
    const delay = RETRY_DELAYS_MS[retry];
    if (delay === undefined) throw attempt.error;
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
 * would be refused as a replay.
 */
export function refreshSession(): Promise<AuthSession | null> {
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
  listeners.clear();
  channel?.close();
  channel = null;
}
