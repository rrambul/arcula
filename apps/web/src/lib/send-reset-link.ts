import { createClient } from "@/lib/supabase/client";
import { UPDATE_PASSWORD_PATH } from "@/lib/auth-callback";

/** Emails a password reset link that lands on /update-password. */
export const sendResetLink = (email: string) =>
  createClient().auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/auth/callback?next=${UPDATE_PASSWORD_PATH}`,
  });
