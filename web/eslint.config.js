// Lint rules for the web app. They enforce the parts of web/AGENTS.md a tool can check.
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import globals from "globals";
import tseslint from "typescript-eslint";

// Tests and test helpers may run longer than the size limits for app code.
const TEST_FILES = ["src/**/*.test.ts", "src/**/*.test.tsx", "src/test/**"];

export default defineConfig(
  // Generated code is never edited by hand, so it isn't linted either.
  { ignores: ["dist", "src/api/schema.ts", "src/components/ui"] },

  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  reactHooks.configs.flat.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    languageOptions: {
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { "simple-import-sort": simpleImportSort },
    rules: {
      "simple-import-sort/imports": "error",
      "simple-import-sort/exports": "error",
      "no-console": "error",
      "no-restricted-syntax": [
        "error",
        { selector: "TSEnumDeclaration", message: "Use a string union instead of an enum." },
      ],
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    files: ["src/**"],
    rules: {
      // `as` casts belong only in api/, where response data enters the app.
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "no-restricted-exports": ["error", { restrictDefaultExports: { direct: true } }],
    },
  },
  {
    files: ["src/api/**"],
    rules: {
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "as" }],
    },
  },
  {
    files: ["src/**/*.tsx"],
    ignores: TEST_FILES,
    rules: { "max-lines": ["error", { max: 120 }] },
  },
  {
    files: ["src/**/*.ts"],
    ignores: TEST_FILES,
    rules: { "max-lines": ["error", { max: 150 }] },
  },
  {
    // The one file that may write to the console.
    files: ["src/lib/logger.ts"],
    rules: { "no-console": "off" },
  },
  {
    // Config files run in Node and sit outside the TypeScript project.
    files: ["*.js"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
);
