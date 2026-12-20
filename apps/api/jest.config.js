module.exports = {
  moduleFileExtensions: ["js", "json", "ts"],
  rootDir: "src",
  testRegex: ".*\\.spec\\.ts$",
  transform: {
    "^.+\\.(t|j)s$": "ts-jest",
  },
  collectCoverageFrom: ["**/*.(t|j)s"],
  coveragePathIgnorePatterns: [
    "main\\.ts$",
    "cli/reset-password\\.ts$",
    "cli/restore-backup\\.ts$",
    "instrument\\.ts$",
    "\\.module\\.ts$",
    "\\.d\\.ts$",
  ],
  coverageThreshold: {
    global: { statements: 75, branches: 75, functions: 75, lines: 75 },
  },
  coverageDirectory: "../coverage",
  testEnvironment: "node",
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },
};
