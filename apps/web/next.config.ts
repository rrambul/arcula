import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";
import createNextIntlPlugin from "next-intl/plugin";
import { version as appVersion } from "./package.json";
import { EXPERIMENTAL_CONFIG } from "./src/lib/build-config";
import { buildSecurityHeaders } from "./src/lib/security-headers";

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
          apiUrl: process.env.NEXT_PUBLIC_API_URL,
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
          posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST,
        }),
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withSentryConfig(withNextIntl(nextConfig), {
  silent: true,
  widenClientFileUpload: true,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  disableLogger: true,
});
