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
      thresholds: { statements: 75, branches: 75, functions: 75, lines: 75 },
    },
  },
});
