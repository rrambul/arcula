import { z } from "zod";
import type { FieldError, FieldErrors, FieldValues } from "react-hook-form";
import { ApiError } from "./api-error";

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

/**
 * Sign-up and first-run setup: a name, an email and a new password typed
 * twice; setup also needs the one-time code from the server's log.
 */
export function newAccountSchema(requireSetupCode: boolean) {
  return z
    .object({
      setupCode: z.string().optional(),
      displayName: z.string().trim().min(1, "displayNameRequired").max(100, "displayNameTooLong"),
      email: emailField,
      ...newPasswordFields,
    })
    .refine(passwordsMatch, MISMATCH)
    .refine((v) => !requireSetupCode || (v.setupCode ?? "").trim().length > 0, {
      message: "setupCodeRequired",
      path: ["setupCode"],
    });
}

export const signUpSchema = newAccountSchema(false);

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

/** The auth forms, each of which reads a failure its own way. */
export type AuthForm =
  "login" | "signup" | "setup" | "resetRequest" | "resetConfirm" | "changePassword";

/** What each form makes of a status the API answers with. */
const STATUS_KEYS: Record<AuthForm, Partial<Record<number, string>>> = {
  login: { 401: "invalidCredentials", 403: "accountDisabled" },
  signup: { 400: "inviteInvalid", 403: "inviteRequired", 409: "userAlreadyExists" },
  setup: { 403: "setupCodeWrong", 409: "alreadySetUp" },
  resetRequest: {},
  resetConfirm: { 400: "resetLinkInvalid" },
  changePassword: { 401: "sessionExpired", 403: "currentPasswordWrong" },
};

/**
 * The `auth.errors.*` key for a failed auth call. The API's own message is
 * English, so the forms never show it: they show the translated key, and a
 * failure this does not know becomes the generic one.
 */
export function authErrorKey(error: unknown, form: AuthForm): string {
  // fetch rejects (a TypeError) only when the request never got an answer.
  if (!(error instanceof ApiError)) return "errors.network";
  if (error.statusCode === 429) return "errors.rateLimited";
  if (form === "signup" && error.statusCode === 400 && /different email/i.test(error.message)) {
    return "errors.inviteEmailMismatch";
  }
  return `errors.${STATUS_KEYS[form][error.statusCode] ?? "generic"}`;
}
