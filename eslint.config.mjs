// @ts-check
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import nextPlugin from "@next/eslint-plugin-next";
import globals from "globals";

// A dark-mode text/border color, or a dark chip background, from a palette the
// semantic tokens cover. Used by the web block below.
const RAW_MEANING_COLOR =
  "/dark:!?(text|border)-(green|emerald|red|rose|amber|yellow)-\\d|dark:bg-(green|emerald|red|rose|amber|yellow)-950/";

const TEST_FILES = [
  "**/*.{spec,test}.{ts,tsx}",
  "**/*.int-spec.ts",
  "**/test-utils/**",
  "**/__mocks__/**",
  "**/screen-tests/**",
  "apps/web/integration-tests/**",
  "apps/api/test/**",
];

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/coverage/**",
      "**/build/**",
      "apps/web/public/**",
      "**/next-env.d.ts",
      "**/*.config.{js,cjs,mjs,ts}",
      "**/jest.*.js",
      "**/vitest.setup.ts",
      ".dependency-cruiser.cjs",
      "eslint.config.mjs",
      // Plain Node scripts for CI checks, like the config files above.
      "scripts/**",
      // The landing page: plain browser JS and a Node build script, outside every tsconfig.
      "site/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          // Files no tsconfig includes: one-off scripts and the zustand test mock.
          // With no root tsconfig.json those files would get TypeScript's non-strict
          // defaults; the base config is the strict one every workspace extends.
          defaultProject: "tsconfig.base.json",
          allowDefaultProject: ["apps/web/__mocks__/*.ts"],
        },
        tsconfigRootDir: import.meta.dirname,
      },
      globals: { ...globals.node },
    },
  },
  {
    rules: {
      // `onClick={() => setOpen(false)}` returns void on purpose; a braced body adds nothing.
      "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],
      // A number in a template literal is the common, safe case.
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      // React ignores what an event handler returns, so `onClick={async () => …}` is
      // fine. Every other place a promise goes where void is expected stays an error.
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],
      // NestJS modules are empty classes that exist for their decorator.
      "@typescript-eslint/no-extraneous-class": ["error", { allowWithDecorator: true }],
    },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    plugins: { "@next/next": nextPlugin },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
    },
    settings: { next: { rootDir: "apps/web" } },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
    },
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ["apps/web/**/*.tsx"],
    ...jsxA11y.flatConfigs.recommended,
  },
  {
    // Meaning colors (income, loss, caution) come from the semantic tokens in
    // globals.css: text-positive, bg-negative-muted, border-warning/30, … A raw
    // light/dark pair such as `text-red-700 dark:text-red-400` drifts from the
    // others. Decorative palettes (investment types, the brand panel) are exempt.
    files: ["apps/web/src/**/*.{ts,tsx}"],
    ignores: [
      ...TEST_FILES,
      "apps/web/src/features/investments/components/investment-type.tsx",
      "apps/web/src/components/auth/auth-brand-panel.tsx",
      "apps/web/src/components/ui/logo.tsx",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...["Literal[value=%RE%]", "TemplateElement[value.raw=%RE%]"].map((selector) => ({
          selector: selector.replace("%RE%", RAW_MEANING_COLOR),
          message:
            "Use a semantic color token (positive, negative, warning, info, or their -muted) instead of a raw light/dark color pair.",
        })),
      ],
    },
  },
  {
    // Tests: CLAUDE.md allows `as any` in test mocks, and a jest/vitest mock is
    // `any`-typed, so every use of one trips the no-unsafe-* family. `expect(mock.fn)`
    // is the mocking API, not an unbound call. `!` after a find in a test is an
    // assertion the test itself checks. `useQueryStub()`/`useMutationStub()` are
    // factories named after the hook they stand in for, not hooks. A mock such as
    // `vi.fn(async () => x)` is async to return a promise, with nothing to await.
    files: TEST_FILES,
    rules: {
      "react-hooks/rules-of-hooks": "off",
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },
  {
    // Web tests drive the UI the way a user does. fireEvent skips focus, pointer
    // events and native form validation; the few cases user-event cannot drive
    // (a native color or range input, drag and drop) disable this with a reason.
    files: ["apps/web/**/*.{spec,test}.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["@testing-library/react", "@testing-library/dom"].map((name) => ({
            name,
            importNames: ["fireEvent"],
            message:
              "Use user-event: renderWithUser() from @/test-utils or userEvent.setup(), and await user.click/type/keyboard.",
          })),
        },
      ],
    },
  },
);
