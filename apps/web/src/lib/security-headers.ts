/**
 * Content-Security-Policy and the rest of the security headers Next serves on
 * every route. Lives in src/lib (next.config.ts imports it) so the policy can
 * be unit-tested without booting Next.
 */

export interface CspEnv {
  nodeEnv?: string;
  /** NEXT_PUBLIC_SENTRY_DSN: when set, its host may receive error reports. */
  sentryDsn?: string;
}

/** The origin of a Sentry (or GlitchTip) DSN, or null when it is unset or malformed. */
export function sentryOrigin(dsn: string | undefined): string | null {
  if (!dsn) return null;
  try {
    return new URL(dsn).origin;
  } catch {
    return null;
  }
}

export function buildCsp(env: CspEnv): string {
  const isProduction = env.nodeEnv === "production";
  const sentry = sentryOrigin(env.sentryDsn);

  // Next's dev runtime (React Refresh, source maps) needs eval; production
  // bundles do not. 'unsafe-inline' stays for now: Next emits inline bootstrap
  // scripts and a nonce-based policy needs middleware plumbing that is out of
  // scope here.
  const scriptSources = ["'self'", "'unsafe-inline'", ...(isProduction ? [] : ["'unsafe-eval'"])];

  // The API is on this same origin (Next rewrites /api/*), so nothing else is
  // contacted unless the admin turned error reporting on.
  const connectSources = ["'self'", ...(sentry ? [sentry] : [])];

  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    // next/font downloads the fonts at build time and serves them from this origin.
    "font-src 'self'",
    `connect-src ${connectSources.join(" ")}`,
    "worker-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function buildSecurityHeaders(env: CspEnv): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: buildCsp(env) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "X-DNS-Prefetch-Control", value: "off" },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  ];
}
