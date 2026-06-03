// @ts-check
const tseslint = require("typescript-eslint");

module.exports = tseslint.config(
  // Recommended TypeScript rules
  ...tseslint.configs.recommended,
  {
    // Relax a couple of rules that fire in test files but are not real issues
    files: ["src/__tests__/**/*.ts"],
    rules: {
      // Test files often use non-null assertions and any — that's acceptable
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    // Ignore build output (no dist yet, but future-proof)
    ignores: ["dist/**"],
  },
);
