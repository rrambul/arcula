const MIN_PASSWORD = 8;

/** The i18n key of the one message a new-password form shows, or null when the pair is fine. */
export type PasswordPairError = "auth.passwordTooShort" | "auth.passwordMismatch";

/**
 * Why a new password typed twice can't be submitted yet. "Too short" wins over
 * a mismatch, so the user fixes the password before retyping it.
 */
export function passwordPairError(password: string, confirm: string): PasswordPairError | null {
  if (password.length < MIN_PASSWORD) return "auth.passwordTooShort";
  if (password !== confirm) return "auth.passwordMismatch";
  return null;
}
