import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";

export default defineConfig({
  extends: [core, react],
  ignorePatterns: [
    // Generated: env.d.ts by the dev server, the schema tree by `adk typegen`.
    "env.d.ts",
    "src/config/schemas/**",
    // Vendored by `skills add`.
    ".agents/skills/**",
    ".claude/skills/**",
  ],
  overrides: [
    {
      // Written by `shadcn add`, and rewritten verbatim on every re-add.
      files: ["src/components/ui/**"],
      rules: {
        "func-style": "off",
        "import/consistent-type-specifier-style": "off",
        "react/function-component-definition": "off",
        "sort-keys": "off",
      },
    },
  ],
  rules: {
    "react/react-in-jsx-scope": "off",
  },
});
