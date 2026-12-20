/**
 * What the root layout needs to know about the route it is wrapping.
 *
 * A layout can't read the pathname on its own, so the Supabase middleware
 * stamps the resolved (post-rewrite) path onto the request headers and the root
 * layout reads it back from here.
 */

/** Request header carrying the resolved pathname, set by the middleware. */
export const PATHNAME_HEADER = "x-pathname";

/**
 * Routes that let the document scroll instead of an inner container.
 *
 * `body` is `overflow: hidden` globally (see globals.css) because the dashboard
 * runs its own scroll area inside a full-height shell. The public marketing page
 * and the legal pages want the native document scroll so mobile browsers can
 * collapse their URL bar and restore scroll position on back-navigation.
 *
 * Every link into or out of one of these routes must be a plain `<a>` (rule 2
 * below): a client-side navigation keeps the `<body>` class of the page it left,
 * so the landing would not scroll after the privacy policy, and the privacy
 * policy would not scroll after a dashboard page.
 */
const DOCUMENT_SCROLL_ROUTES = new Set(["/welcome", "/privacy", "/terms"]);

export function usesDocumentScroll(pathname: string | null | undefined): boolean {
  return pathname != null && DOCUMENT_SCROLL_ROUTES.has(pathname);
}

/**
 * Namespaces the root layout's own client islands need on every route:
 * query-provider → `errors`, cookie-consent → `legal`, theme-toggle → `theme`.
 * `common` rides along as the generic catch-all for shared UI copy.
 */
export const ROOT_ISLAND_NAMESPACES = ["common", "errors", "legal", "theme"] as const;

/**
 * Routes whose client subtree needs nothing beyond {@link ROOT_ISLAND_NAMESPACES},
 * mapped to the extra namespaces they do need. Every other route gets the whole
 * catalog, which is the safe default.
 *
 * Two rules before adding a route here:
 *
 * 1. Check every `"use client"` component it renders — a missing namespace
 *    surfaces as raw message keys (`auth.signIn`), not an error.
 * 2. Make every internal link on it a plain `<a>`, never `next/link`. The root
 *    layout is shared across routes, so Next.js does not re-render it on a
 *    client-side navigation: the trimmed catalog this route was served with
 *    stays mounted and the destination renders raw keys. Only a full page load
 *    re-runs the layout and restores the whole catalog. (The same staleness
 *    applies to {@link usesDocumentScroll} — the `<body>` scroll class would
 *    follow you out of the route too.)
 */
const TRIMMED_ROUTES: Record<string, readonly string[]> = {
  // The landing page is a Server Component; its copy never reaches the client.
  "/welcome": [],
};

/**
 * Trims the message catalog down to what the route's client components actually
 * read. Serializing all 38 namespaces into the RSC payload costs ~53 KB on a
 * marketing page that needs about 1.
 */
export function clientMessagesFor<T extends object>(
  messages: T,
  pathname: string | null | undefined,
): T {
  const extra = pathname == null ? undefined : TRIMMED_ROUTES[pathname];
  if (!extra) return messages;

  const source = messages as Record<string, unknown>;
  const trimmed: Record<string, unknown> = {};
  for (const namespace of [...ROOT_ISLAND_NAMESPACES, ...extra]) {
    if (namespace in source) trimmed[namespace] = source[namespace];
  }
  return trimmed as T;
}
