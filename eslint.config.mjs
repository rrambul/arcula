// @ts-check
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import nextPlugin from "@next/eslint-plugin-next";
import globals from "globals";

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
      "**/.expo/**",
      "**/coverage/**",
      "**/build/**",
      "apps/mobile/ios/**",
      "apps/mobile/android/**",
      "apps/web/public/**",
      "**/next-env.d.ts",
      "**/expo-env.d.ts",
      "**/*.config.{js,cjs,mjs,ts}",
      "**/jest.*.js",
      "**/vitest.setup.ts",
      ".dependency-cruiser.cjs",
      "eslint.config.mjs",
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
          allowDefaultProject: [
            "apps/api/scripts/*.ts",
            "apps/mobile/scripts/*.js",
            "apps/web/__mocks__/*.ts",
          ],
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
    files: ["apps/web/**/*.{ts,tsx}", "apps/mobile/**/*.{ts,tsx}"],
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
);
