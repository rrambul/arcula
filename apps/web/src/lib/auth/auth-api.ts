import type { AuthSession, AuthStatus } from "@arcula/shared-types";
import { toApiError } from "@/lib/api-error";
import { clearDataCache } from "@/lib/pwa/data-cache";
import { clearSession, getAccessToken, setSession, withRefreshLock } from "./session";

/** The public auth calls. They need no access token, and they set the session they get back. */

async function post(path: string, body?: unknown, token?: string | null): Promise<Response> {
  const response = await fetch(`/api/auth${path}`, {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw await toApiError(response);
  return response;
}

async function startSession(path: string, body: unknown): Promise<AuthSession> {
  const session = (await (await post(path, body)).json()) as AuthSession;
  // Whoever used this browser before must not show up in this user's offline data.
  await clearDataCache();
  setSession(session);
  return session;
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const response = await fetch("/api/auth/setup", { credentials: "same-origin" });
  if (!response.ok) throw await toApiError(response);
  return (await response.json()) as AuthStatus;
}

export const setupAdmin = (input: {
  email: string;
  password: string;
  displayName: string;
  setupCode: string;
}) => startSession("/setup", input);

export const signUp = (input: {
  email: string;
  password: string;
  displayName: string;
  inviteToken?: string;
}) => startSession("/signup", input);

export const signIn = (input: { email: string; password: string }) => startSession("/login", input);

/** Ends the session on the server, then everywhere in this browser. */
export async function signOut(): Promise<void> {
  try {
    await withRefreshLock(() => post("/logout"));
  } finally {
    clearSession();
    await clearDataCache();
  }
}

export async function requestPasswordReset(email: string, locale: string): Promise<void> {
  await post(`/reset/request?locale=${encodeURIComponent(locale)}`, { email });
}

export async function confirmPasswordReset(token: string, password: string): Promise<void> {
  await post("/reset/confirm", { token, password });
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await post("/password", { currentPassword, newPassword }, await getAccessToken());
}
