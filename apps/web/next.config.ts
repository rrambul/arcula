import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";
import createNextIntlPlugin from "next-intl/plugin";
import { version as appVersion } from "./package.json";
import { EXPERIMENTAL_CONFIG } from "./src/lib/build-config";
import { buildSecurityHeaders } from "./src/lib/security-headers";
import { API_INTERNAL_URL } from "./src/lib/auth/api-origin";

const nextConfig: NextConfig = {
  output: process.env.NODE_ENV === "production" ? "standalone" : undefined,
  // Single source of truth: the app version comes from this package's package.json
  // and is exposed to client components via NEXT_PUBLIC_APP_VERSION.
  env: {
    NEXT_PUBLIC_APP_VERSION: appVersion,
  },
  transpilePackages: ["@arcula/shared-types", "@arcula/shared-validators", "@arcula/shared-utils"],
  // Barrel-heavy packages: import only the modules actually used so dev
  // compiles and client bundles stay smaller. The dev segment explorer is off:
  // it broke useId hydration. See src/lib/build-config.ts.
  experimental: EXPERIMENTAL_CONFIG,
  async headers() {
    // Policy lives in src/lib/security-headers.ts (unit-tested there).
    return [
      {
        source: "/(.*)",
        headers: buildSecurityHeaders({
          nodeEnv: process.env.NODE_ENV,
          sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
        }),
      },
    ];
  },
  // One origin for the browser: the API answers under this app's /api, so the
  // refresh cookie is first-party and no CORS is needed. Next reads this at
  // build time; the Docker image is built for the compose service name.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_INTERNAL_URL}/api/:path*` }];
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withSentryConfig(withNextIntl(nextConfig), {
  // The Sentry build plugin reports usage to sentry.io on every `next build`
  // unless told not to; a self-built image sends nothing (scripts/check-no-telemetry.mjs).
  telemetry: false,
  silent: true,
  widenClientFileUpload: true,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  disableLogger: true,
});
