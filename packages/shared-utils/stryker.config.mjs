// Mutation testing for the money math: Stryker changes the code (a + into a -,
// a < into a <=, …) and checks that a test fails. A surviving mutant is a bug
// the tests would not catch. Run: pnpm test:mutation
export default {
  testRunner: "vitest",
  vitest: { related: false },
  plugins: ["@stryker-mutator/vitest-runner"],
  mutate: [
    "src/installment.ts",
    // Not xirr.ts: it has two solvers (Newton, then bisection) that reach the
    // same 4-decimal answer, so a mutant that breaks one is hidden by the other.
    // Its exact-value tests live in xirr.test.ts.
    "src/cdi.ts",
    "src/format.ts",
    "src/investment.ts",
    "src/budget.ts",
  ],
  reporters: ["clear-text", "progress"],
  coverageAnalysis: "perTest",
  thresholds: { high: 90, low: 80, break: 80 },
  tempDirName: "node_modules/.stryker-tmp",
};
