// Specs that run against a real Postgres (see test/integration/database.ts).
// They cover what a mocked Prisma cannot: raw SQL, rollbacks and races.
module.exports = {
  moduleFileExtensions: ["js", "json", "ts"],
  rootDir: ".",
  testRegex: "test/integration/.*\\.int-spec\\.ts$",
  transform: {
    "^.+\\.(t|j)s$": ["ts-jest", { tsconfig: "<rootDir>/test/tsconfig.json" }],
  },
  testEnvironment: "node",
  testTimeout: 30_000,
};
