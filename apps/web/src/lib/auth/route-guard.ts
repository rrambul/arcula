/** Where a page request goes, from what the middleware can see without a database. */

/** The httpOnly cookie that holds the refresh token (set by the API). */
export const REFRESH_COOKIE = "arcula_refresh";

/** Reachable by anyone: PWA and brand assets, robots.txt and the offline page. */
const PUBLIC_PATHS = [
  "/sw.js",
  "/manifest.webmanifest",
  "/offline",
  "/pwa-icon",
  "/icon",
  "/apple-icon",
  "/robots.txt",
];

/** Pages for signed-out visitors; a signed-in visitor is sent to the dashboard. */
const SIGNED_OUT_PAGES = ["/login", "/signup", "/forgot-password", "/invite"];

/** Reachable either way: a reset link may be opened in a browser that is signed in. */
const EITHER_WAY_PAGES = ["/update-password"];

const SETUP_PAGE = "/setup";

function matches(pathname: string, paths: string[]): boolean {
  return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function isPublicAsset(pathname: string): boolean {
  return matches(pathname, PUBLIC_PATHS);
}

export type RouteDecision = { kind: "next" } | { kind: "redirect"; to: string };

/**
 * `hasSession` only means the refresh cookie is there; the API still checks
 * it. A cookie that no longer works is cleared by the first refresh, and the
 * next navigation lands here without it.
 */
export function decideRoute(input: {
  pathname: string;
  hasSession: boolean;
  /** Asked only for signed-out visitors: true until the first account exists. */
  needsSetup: boolean;
}): RouteDecision {
  const { pathname, hasSession, needsSetup } = input;
  if (isPublicAsset(pathname) || matches(pathname, EITHER_WAY_PAGES)) return { kind: "next" };

  if (hasSession) {
    return matches(pathname, [...SIGNED_OUT_PAGES, SETUP_PAGE])
      ? { kind: "redirect", to: "/" }
      : { kind: "next" };
  }

  if (needsSetup) {
    return pathname === SETUP_PAGE ? { kind: "next" } : { kind: "redirect", to: SETUP_PAGE };
  }
  if (pathname === SETUP_PAGE) return { kind: "redirect", to: "/login" };
  return matches(pathname, SIGNED_OUT_PAGES)
    ? { kind: "next" }
    : { kind: "redirect", to: "/login" };
}
