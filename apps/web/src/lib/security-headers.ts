/**
 * Content-Security-Policy and the rest of the security headers Next serves on
 * every route. Lives in src/lib (next.config.ts imports it) so the policy can
 * be unit-tested without booting Next.
 */

export interface CspEnv {
  nodeEnv?: string;
  apiUrl?: string;
  supabaseUrl?: string;
  posthogHost?: string;
}

export const DEFAULT_POSTHOG_HOST = "https://us.i.posthog.com";

export function buildCsp(env: CspEnv): string {
  const isProduction = env.nodeEnv === "production";
  const apiUrl = env.apiUrl || "";
  const supabaseUrl = env.supabaseUrl || "";
  const posthogHost = env.posthogHost || DEFAULT_POSTHOG_HOST;

  // Next's dev runtime (React Refresh, source maps) needs eval; production
  // bundles do not. 'unsafe-inline' stays for now: Next emits inline bootstrap
  // scripts and a nonce-based policy needs middleware plumbing that is out of
  // scope here.
  const scriptSources = ["'self'", "'unsafe-inline'", ...(isProduction ? [] : ["'unsafe-eval'"])];

  const connectSources = [
    "'self'",
    "https://*.supabase.co",
    "https://*.ingest.sentry.io",
    posthogHost,
    "https://*.posthog.com",
    ...(apiUrl ? [apiUrl] : []),
    ...(supabaseUrl ? [supabaseUrl] : []),
  ];

  // Nothing in the app loads remote images today (icons are data URIs); the
  // Supabase host is allowed so avatars/storage can be used without reopening
  // the policy to every https origin.
  const imgSources = ["'self'", "data:", "blob:", ...(supabaseUrl ? [supabaseUrl] : [])];

  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSources.join(" ")}`,
    "font-src 'self' https://fonts.gstatic.com https://fonts.googleapis.com",
    "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com",
    `connect-src ${connectSources.join(" ")}`,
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
    { key: "X-DNS-Prefetch-Control", value: "on" },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  ];
}
