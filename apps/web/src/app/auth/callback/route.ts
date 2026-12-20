import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callbackFailurePath, safeNextPath } from "@/lib/auth-callback";

/**
 * Exchanges the auth `code` from an email link (sign-up confirmation, password
 * recovery) for a session, then redirects to `next` (an internal path). The
 * recovery email points here with `next=/update-password`, so the user lands
 * on the form that sets a new password; the sign-up confirmation has no
 * `next` and lands on the dashboard. A link that fails goes to the notice that
 * fits its flow (see `callbackFailurePath`).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}${callbackFailurePath(searchParams)}`);
}
