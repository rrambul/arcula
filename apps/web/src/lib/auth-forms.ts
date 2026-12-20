import { z } from "zod";
import type { FieldError, FieldErrors, FieldValues } from "react-hook-form";

// Validation messages are i18n keys. Both the `auth` and `settings` namespaces
// define them, and each form translates with its own namespace.

/**
 * The auth forms turn off the browser's own validation (`noValidate`): its
 * bubbles speak the browser's language, not the app's. These checks replace it.
 */
const emailField = z.string().trim().min(1, "emailRequired").email("invalidEmail");

export const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, "passwordRequired"),
});

export const resetRequestSchema = z.object({ email: emailField });

const MIN_PASSWORD = 8;

const newPasswordFields = {
  password: z.string().min(MIN_PASSWORD, "passwordMinLength"),
  confirmPassword: z.string(),
};
const passwordsMatch = (v: { password: string; confirmPassword: string }) =>
  v.password === v.confirmPassword;
const MISMATCH = { message: "passwordsDoNotMatch", path: ["confirmPassword"] };

/** A new password typed twice. Forms list `password` first, so "too short" shows before a mismatch. */
export const newPasswordSchema = z.object(newPasswordFields).refine(passwordsMatch, MISMATCH);

/** Sign-up: an email and a new password typed twice. */
export const signUpSchema = z
  .object({ email: emailField, ...newPasswordFields })
  .refine(passwordsMatch, MISMATCH);

/** Settings' change-password form: the current password, then a new one typed twice. */
export const changePasswordSchema = z
  .object({
    // Blank never reaches the sign-in check, which would answer "incorrect".
    currentPassword: z.string().min(1, "currentPasswordRequired"),
    newPassword: z.string().min(MIN_PASSWORD, "passwordMinLength"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, MISMATCH);

/**
 * The one message an auth form shows: the server's (set with
 * `setError("root", …)`, already human text), else the first failing field's,
 * translated.
 */
export function authFormError<T extends FieldValues>(
  errors: FieldErrors<T>,
  fields: (keyof T & string)[],
  t: (key: string) => string,
): string | null {
  if (errors.root?.message) return errors.root.message;
  for (const field of fields) {
    const message = errors[field]?.message;
    if (typeof message === "string" && message) return t(message);
  }
  return null;
}

/**
 * The accessibility attributes of one auth field. The field is invalid when it
 * has its own error (described by the `<id>-error` paragraph under it), or when
 * `alsoInvalid` says a form-level error is about it (a wrong password marks the
 * email and the password, nothing else).
 */
export function fieldA11y(
  id: string,
  error: FieldError | undefined,
  alsoInvalid = false,
): { "aria-invalid": true | undefined; "aria-describedby": string | undefined } {
  return {
    "aria-invalid": error || alsoInvalid ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
}

/** A field's error with its message key translated, as `FieldError` renders it. */
export function translatedFieldError(
  error: FieldError | undefined,
  t: (key: string) => string,
): { message: string } | undefined {
  return error?.message ? { message: t(error.message) } : undefined;
}

/** The parts of a Supabase `AuthError` the mapping reads. */
export interface SupabaseAuthErrorLike {
  code?: string;
  name?: string;
  message?: string;
}

const CODE_KEYS: Record<string, string> = {
  invalid_credentials: "invalidCredentials",
  email_not_confirmed: "emailNotConfirmed",
  user_already_exists: "userAlreadyExists",
  email_exists: "userAlreadyExists",
  weak_password: "weakPassword",
  same_password: "samePassword",
  over_email_send_rate_limit: "rateLimited",
  over_request_rate_limit: "rateLimited",
  session_not_found: "sessionMissing",
  session_expired: "sessionMissing",
  email_address_invalid: "invalidEmail",
};

const NAME_KEYS: Record<string, string> = {
  AuthSessionMissingError: "sessionMissing",
  AuthRetryableFetchError: "network",
};

/**
 * The `auth.errors.*` key for a Supabase auth error. Supabase's own message is
 * English and written for developers, so the forms never show it: they show
 * the translated key, and an error this does not know becomes the generic one.
 */
export function supabaseAuthErrorKey(error: SupabaseAuthErrorLike): string {
  const key =
    (error.code ? CODE_KEYS[error.code] : undefined) ||
    (error.name ? NAME_KEYS[error.name] : undefined) ||
    // Older Auth servers send no `code` for a wrong password, only this text.
    (error.message === "Invalid login credentials" ? "invalidCredentials" : undefined) ||
    "generic";
  return `errors.${key}`;
}

/** The `supabaseAuthErrorKey` results that already read right for a signed-in password change. */
const CHANGE_PASSWORD_KEYS = new Set([
  "errors.weakPassword",
  "errors.samePassword",
  "errors.rateLimited",
  "errors.network",
]);

/**
 * The `auth.errors.*` key for a failed password change in settings. The user
 * is signed in there, not following a reset link, so a missing session means
 * their sign-in expired (`sessionMissing` says the reset link did), and a key
 * written for another form (wrong e-mail, account exists) becomes the generic one.
 */
export function changePasswordErrorKey(error: SupabaseAuthErrorLike): string {
  const key = supabaseAuthErrorKey(error);
  if (key === "errors.sessionMissing") return "errors.sessionExpired";
  return CHANGE_PASSWORD_KEYS.has(key) ? key : "errors.generic";
}
