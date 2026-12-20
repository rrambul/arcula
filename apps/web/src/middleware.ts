import { NextResponse, type NextRequest } from "next/server";
import { API_INTERNAL_URL } from "@/lib/auth/api-origin";
import { REFRESH_COOKIE, decideRoute, isPublicAsset } from "@/lib/auth/route-guard";

/** How long a "setup is done" answer is kept before the API is asked again. */
const SETUP_DONE_TTL_MS = 60_000;
let setupDoneUntil = 0;

/**
 * Asked only for signed-out visitors. "Done" is kept for a minute, so a
 * stranger's page loads do not each call the API; "needed" is asked again on
 * each visit until the first account exists. (It can become needed again when
 * the only user deletes their account.)
 */
async function needsSetup(): Promise<boolean> {
  if (Date.now() < setupDoneUntil) return false;
  try {
    const response = await fetch(`${API_INTERNAL_URL}/api/auth/setup`, { cache: "no-store" });
    if (!response.ok) return false;
    const status = (await response.json()) as { needsSetup?: boolean };
    if (status.needsSetup === true) return true;
    setupDoneUntil = Date.now() + SETUP_DONE_TTL_MS;
    return false;
  } catch {
    // The API is down: send people to /login, which shows the error when they sign in.
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isPublicAsset(pathname)) return NextResponse.next();

  const hasSession = request.cookies.has(REFRESH_COOKIE);
  const decision = decideRoute({
    pathname,
    hasSession,
    needsSetup: hasSession ? false : await needsSetup(),
  });
  if (decision.kind === "next") return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = decision.to;
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  // Not /api (rewritten to the API, which checks its own auth), not build assets or images.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
