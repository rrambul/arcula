/**
 * Where the Next server reaches the API: the rewrites of `/api/*` and the
 * middleware's setup check. Server-only (no NEXT_PUBLIC_): the browser always
 * calls its own origin. The default suits `pnpm dev`; the Docker image is
 * built with the compose service name (http://api:3001).
 */
export const API_INTERNAL_URL = (process.env.API_INTERNAL_URL || "http://localhost:3001").replace(
  /\/+$/,
  "",
);
