/**
 * Public origin of the marketing site — the single source of truth for
 * canonical, Open Graph, robots and sitemap URLs. Override with
 * NEXT_PUBLIC_SITE_URL with the install's own address; defaults to a local
 * dev server. Trailing slashes are stripped so callers can append paths.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);
