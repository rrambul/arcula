import { vi } from "vitest";
import { UserRole, type AuthSession, type AuthUser } from "@arcula/shared-types";

export function makeAuthUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return { id: "user-1", email: "sam@example.com", role: UserRole.MEMBER, ...overrides };
}

export function makeAuthSession(overrides: Partial<AuthSession> = {}): AuthSession {
  return { accessToken: "access-1", expiresIn: 900, user: makeAuthUser(), ...overrides };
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
