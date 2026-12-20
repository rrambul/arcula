import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/index.ts", "**/*.d.ts"],
      reporter: ["text", "text-summary"],
      thresholds: { statements: 85, branches: 85, functions: 85, lines: 85 },
    },
  },
});
