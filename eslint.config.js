import js from "@eslint/js";
import ts from "typescript-eslint";
import svelte from "eslint-plugin-svelte";
import prettier from "eslint-config-prettier";
import globals from "globals";
import { loadConfig } from "@sveltejs/load-config";

const svelteConfig = (await loadConfig("./", { traverse: false }))?.config;

export default ts.config(
  js.configs.recommended,
  ...ts.configs.recommended,
  ...svelte.configs.recommended,
  prettier,
  ...svelte.configs.prettier,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        __APP_VERSION__: "readonly",
        __LAST_UPDATED__: "readonly",
        __TURNSTILE_SITE_KEY__: "readonly",
        __ATPROTO_SIGNING_KEY__: "readonly",
        __ATPROTO_HOST__: "readonly"
      },
      ecmaVersion: 2020,
      sourceType: "module"
    },
    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_"
        }
      ]
    }
  },
  {
    files: ["**/*.svelte", "**/*.svelte.ts", "**/*.svelte.js"],
    languageOptions: {
      parserOptions: {
        parser: ts.parser,
        extraFileExtensions: [".svelte"],
        svelteConfig
      }
    }
  },
  {
    ignores: [
      ".DS_Store",
      "node_modules/",
      "build/",
      ".svelte-kit/",
      "package/",
      "archive/",
      ".env",
      ".env.*",
      "!.env.example",
      ".claude/",
      ".vscode/",
      ".netlify/",
      ".fallow/",
      "static/admin/sveltia-cms.js",
      "static/admin/chunks/",
      "test-results/",
      "playwright-report/",
      "blob-report/",
      "playwright/.cache/"
    ]
  }
);
