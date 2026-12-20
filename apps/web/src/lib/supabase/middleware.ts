import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "./env";

interface CookieToSet {
  name: string;
  value: string;
  options?: Record<string, unknown>;
}

// PWA + brand assets that must be reachable without an auth redirect.
const PUBLIC_PATHS = [
  "/sw.js",
  "/manifest.webmanifest",
  "/offline",
  "/pwa-icon",
  "/apple-icon",
  "/auth/callback",
  // Tells crawlers to stay out, so it must answer without an auth redirect.
  "/robots.txt",
];

/**
 * Supabase stores the session in `sb-<project-ref>-auth-token` (chunked into
 * `.0`, `.1`, … when it's long). No such cookie means the visitor is definitively
 * logged out, so we can skip the session check entirely — it matters on
 * the public landing page, where that call would otherwise sit in front of every
 * first-time visit and every crawl.
 */
function hasAuthCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"));
}

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    PUBLIC_PATHS.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`) || pathname.startsWith(`${p}?`),
    )
  ) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  async function signedInUser() {
    const { url, anonKey } = supabaseConfig();
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- we pass getAll/setAll; @supabase/ssr 0.6.1 types `options` from a supabase-js path 2.119 no longer ships, so it resolves to `any` and matches the deprecated get/set overload
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    });

    // getClaims checks the access token's signature against Supabase's
    // published key (fetched once, then cached) instead of asking the Auth
    // server on every navigation. It still refreshes an expired session first,
    // which writes the new cookies through setAll.
    const { data } = await supabase.auth.getClaims();
    return data?.claims ?? null;
  }

  const user = hasAuthCookie(request) ? await signedInUser() : null;

  const isAuthPage =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/forgot-password");
  // Reachable with a recovery session (logged in) or a direct visit (logged out).
  const isReset = pathname === "/update-password";

  if (user) {
    // Signed-in users skip the sign-in pages.
    if (isAuthPage) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      return NextResponse.redirect(url);
    }
    return supabaseResponse;
  }

  // Auth pages and the password reset pass through; everything else → login.
  if (isAuthPage || isReset) {
    return supabaseResponse;
  }

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  return NextResponse.redirect(url);
}
