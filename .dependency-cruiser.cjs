/**
 * Architecture rules that used to live only in CLAUDE.md. `pnpm depcruise`
 * checks them in CI, once per app, each with its own tsconfig (the `@/` alias
 * differs per app).
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Circular imports hide the real dependency direction and break module init order.",
      from: {},
      // A cycle that needs an `import type` edge vanishes at runtime: skip it.
      to: { circular: true, viaOnly: { dependencyTypesNot: ["type-only"] } },
    },
    {
      name: "domain-is-innermost",
      severity: "error",
      comment: "An API module's domain/ imports nothing from its outer layers.",
      from: { path: "^apps/api/src/modules/[^/]+/domain/" },
      to: {
        path: "^apps/api/src/(modules/[^/]+/(application|infrastructure|presentation)|infrastructure)/",
      },
    },
    {
      name: "shared-domain-is-innermost",
      severity: "error",
      comment:
        "The API's shared kernel (src/shared/domain/: types every domain may use) imports no module and no infrastructure.",
      from: { path: "^apps/api/src/shared/domain/" },
      to: { path: "^apps/api/src/(modules|infrastructure)/" },
    },
    {
      name: "no-prisma-service-outside-infrastructure",
      severity: "error",
      comment:
        "Use cases never inject PrismaService: go through a repository or a DAO. Only infrastructure/ and the two whole-table dumps (backup snapshot, profile export) may.",
      from: {
        path: "^apps/api/src/",
        pathNot: [
          "^apps/api/src/infrastructure/",
          "^apps/api/src/modules/backup/backup\\.service\\.ts$",
          "^apps/api/src/modules/profile/application/queries/export-data\\.use-case\\.ts$",
          "\\.spec\\.ts$",
        ],
      },
      to: { path: "^apps/api/src/infrastructure/prisma/prisma\\.service\\.ts$" },
    },
    {
      name: "no-ai-sdk-outside-ai-infrastructure",
      severity: "error",
      comment:
        "All AI goes through IAiProvider (AI_PROVIDER). Only infrastructure/ai/ talks to a vendor SDK.",
      from: { path: "^apps/api/src/", pathNot: "^apps/api/src/infrastructure/ai/" },
      to: { path: "node_modules/(@anthropic-ai|openai)/" },
    },
    {
      name: "web-feature-through-index",
      severity: "error",
      comment:
        "A web feature uses another feature through that feature's index.ts barrel, or a data hook from its api/ folder. Hooks import no components, so taking one from api/ cannot pull a component cycle in through the barrel.",
      from: { path: "^apps/web/src/features/([^/]+)/" },
      to: {
        path: "^apps/web/src/features/([^/]+)/",
        pathNot: [
          "^apps/web/src/features/$1/",
          "^apps/web/src/features/[^/]+/index\\.tsx?$",
          "^apps/web/src/features/[^/]+/api/[^/]+\\.tsx?$",
        ],
      },
    },
    {
      name: "no-cross-package-relative-import",
      severity: "error",
      comment:
        "Import another workspace by its package name (@arcula/...), never by a relative path.",
      from: { path: "^(apps|packages)/([^/]+)/" },
      to: {
        dependencyTypes: ["local"],
        path: "^(apps|packages)/([^/]+)/",
        pathNot: "^$1/$2/",
      },
    },
    {
      name: "mobile-no-shared-validators",
      severity: "error",
      comment: "The mobile app depends on shared-types and shared-utils only.",
      from: { path: "^apps/mobile/" },
      to: { path: "(^packages/shared-validators/|@arcula/shared-validators)" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    // vitest.d.ts augments the "vitest" module, which reads as a cycle onto itself.
    exclude: { path: ["(^|/)(dist|\\.next|coverage|\\.expo)/", "(^|/)vitest\\.d\\.ts$"] },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      extensions: [".ts", ".tsx", ".d.ts", ".js", ".jsx", ".json"],
      mainFields: ["module", "main", "types", "typings"],
    },
    reporterOptions: { text: { highlightFocused: true } },
  },
};
