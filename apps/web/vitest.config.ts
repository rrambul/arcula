import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "happy-dom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    exclude: ["node_modules", "integration-tests", ".next", "test-results"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      reporter: ["text", "text-summary"],
      // Measure the whole unit-testable surface (every included file, even those
      // no test imports) so net-new untested files actually move the number.
      // Pages, i18n setup and the middleware are exercised by Playwright E2E,
      // not unit tests, so they are excluded here along with barrels and test
      // utilities. The middleware's routing rules are unit-tested in
      // src/lib/auth/route-guard.ts.
      exclude: [
        "node_modules/",
        "integration-tests/",
        ".next/",
        "test-results/",
        "src/test-utils/**",
        "src/app/**",
        "src/i18n/**",
        "src/middleware.ts",
        "src/components/providers/**",
        "src/components/auth/**",
        "src/components/ui/alert.tsx",
        "src/components/ui/avatar.tsx",
        "src/components/ui/scroll-area.tsx",
        "src/components/ui/sonner.tsx",
        "src/components/ui/switch.tsx",
        "src/components/ui/textarea.tsx",
        "**/index.ts",
        "**/*.test.{ts,tsx}",
        // Web Worker entries run only in a real browser (happy-dom has no OffscreenCanvas);
        // they stay thin and their decisions are unit-tested in the module next to them.
        "**/*.worker.ts",
        "**/*.config.*",
        "**/*.d.ts",
      ],
      // Ratchet floor — honest baseline now that the whole surface is measured.
      // Keep coverage from regressing; raise these as gaps close. Every metric is
      // gated at 75% minimum (statements/lines sit higher as honest ratchets).
      thresholds: { statements: 81, branches: 75, functions: 75, lines: 84 },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
