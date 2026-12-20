/** Where a password reset link lands once its session is set (see `sendResetLink`). */
export const UPDATE_PASSWORD_PATH = "/update-password";

/** `/auth/callback`'s `next` param, kept only when it is an internal path (no open redirect). */
export function safeNextPath(nextParam: string | null): string {
  const next = nextParam ?? "/";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

/**
 * Where `/auth/callback` sends a link it could not use (expired, already used,
 * opened in another browser). A password reset link asks for a new reset link;
 * any other link, such as the sign-up confirmation, goes to sign-in with a
 * notice about a confirmation link, where an unconfirmed e-mail is offered a
 * new one. A reset link carries `next=/update-password`; Supabase may also
 * add `type=recovery`.
 */
export function callbackFailurePath(params: URLSearchParams): string {
  const isRecovery =
    params.get("type") === "recovery" || safeNextPath(params.get("next")) === UPDATE_PASSWORD_PATH;
  return isRecovery ? "/forgot-password?error=invalid_link" : "/login?error=confirmation_failed";
}
