/**
 * Where the Next server reaches the API: the rewrites of `/api/*` and the
 * middleware's setup check. Server-only (no NEXT_PUBLIC_): the browser always
 * calls its own origin. The default is the compose service name.
 */
export const API_INTERNAL_URL = (process.env.API_INTERNAL_URL || "http://localhost:3001").replace(
  /\/+$/,
  "",
);
