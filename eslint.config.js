import js from "@eslint/js";
import astro from "eslint-plugin-astro";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

/** O domínio é puro: não conhece a cena, o servidor, a interface nem bibliotecas de fora. */
const domainBoundary = {
  files: ["src/domain/**/*.ts"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            regex: "(^|/)(scene|drawing|server|islands|components|layouts|pages)(/|$)",
            message: "src/domain não pode depender das outras camadas.",
          },
          {
            regex: "^(three|react|react-dom|astro|astro:.*|drizzle-orm|pg|zod|node:.*)(/|$)",
            message: "src/domain não pode depender de bibliotecas nem do ambiente.",
          },
        ],
      },
    ],
    "no-restricted-globals": [
      "error",
      { name: "window", message: "src/domain não acessa o navegador." },
      { name: "document", message: "src/domain não acessa o navegador." },
      { name: "process", message: "src/domain não acessa o ambiente." },
    ],
  },
};

export default defineConfig(
  {
    ignores: [
      "dist/",
      ".astro/",
      ".vercel/",
      "coverage/",
      "referencia/",
      "playwright-report/",
      "test-results/",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...astro.configs["flat/recommended"],
  ...astro.configs["flat/jsx-a11y-strict"],
  {
    files: ["src/**/*.{ts,tsx,astro}"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["*.{js,ts}", "scripts/**/*.ts", "tests/**/*.ts"],
    languageOptions: { globals: globals.node },
  },
  { files: ["src/**/*.tsx"], ...reactHooks.configs.flat.recommended },
  {
    rules: {
      "no-console": "error",
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
  { files: ["scripts/**/*.ts"], rules: { "no-console": "off" } },
  {
    // No servidor, o registro de erro é a saída padrão de erros.
    files: ["src/server/**/*.ts"],
    languageOptions: { globals: globals.node },
    rules: { "no-console": ["error", { allow: ["error"] }] },
  },
  domainBoundary,
);
