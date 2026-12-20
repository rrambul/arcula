import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const srcDir = new URL("./src", import.meta.url).pathname;

// Logic/hook tests run framework-agnostic; component tests render React Native
// via react-native-web in happy-dom. Native-only modules are stubbed in
// vitest.setup.ts.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^react-native$/, replacement: "react-native-web" },
      { find: "@/", replacement: `${srcDir}/` },
      // Native-only module with no web build; vitest.setup.ts mocks it.
      {
        find: /^expo-secure-store$/,
        replacement: `${srcDir}/test-utils/expo-secure-store.stub.ts`,
      },
    ],
  },
  test: {
    environment: "happy-dom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./vitest.setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test-utils/**",
        "src/screen-tests/**",
        "src/**/*.d.ts",
        // Non-unit-testable glue (mirrors web's exclusions): expo-router layout
        // shells and third-party client initialization.
        "**/_layout.tsx",
        "src/lib/supabase.ts",
        "src/lib/query.tsx",
      ],
      thresholds: { statements: 75, branches: 75, functions: 75, lines: 75 },
    },
  },
});
