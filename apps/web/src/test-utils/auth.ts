import { vi } from "vitest";
import {
  UserRole,
  type AuthSession,
  type AuthUser,
  type InviteInfo,
  type ManagedUser,
  type SessionInfo,
} from "@arcula/shared-types";

export function makeAuthUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return { id: "user-1", email: "sam@example.com", role: UserRole.MEMBER, ...overrides };
}

export function makeAuthSession(overrides: Partial<AuthSession> = {}): AuthSession {
  return { accessToken: "access-1", expiresIn: 900, user: makeAuthUser(), ...overrides };
}

/** A user as the admin's Users page lists them. */
export function makeManagedUser(overrides: Partial<ManagedUser> = {}): ManagedUser {
  return {
    id: "user-2",
    email: "bia@example.com",
    displayName: "Bia",
    role: UserRole.MEMBER,
    disabledAt: null,
    createdAt: "2026-11-02T12:00:00.000Z",
    ...overrides,
  };
}

/** A pending invite, without its one-time link. */
export function makeInvite(overrides: Partial<InviteInfo> = {}): InviteInfo {
  return {
    id: "invite-1",
    email: null,
    role: UserRole.MEMBER,
    expiresAt: "2026-12-27T12:00:00.000Z",
    createdAt: "2026-12-20T12:00:00.000Z",
    ...overrides,
  };
}

/** A signed-in device of the current user. */
export function makeSession(overrides: Partial<SessionInfo> = {}): SessionInfo {
  return {
    id: "session-1",
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    lastActiveAt: "2026-12-20T09:30:00.000Z",
    current: false,
    ...overrides,
  };
}

/** A fetch Response with a JSON body, as the API answers. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/**
 * happy-dom lists `navigator.locks` but answers null; this gives it a Web Lock
 * that runs the callback at once. Returns the `request` spy. Undo with
 * `restoreWebLocks()`.
 */
export function stubWebLocks() {
  const request = vi.fn((_name: string, callback: () => unknown) => Promise.resolve(callback()));
  Object.defineProperty(navigator, "locks", { value: { request }, configurable: true });
  return request;
}

export function restoreWebLocks() {
  // The stub is an own property; deleting it brings back happy-dom's getter.
  Reflect.deleteProperty(navigator, "locks");
}
