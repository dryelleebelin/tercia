import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Testes que precisam de um PostgreSQL de verdade: `npm run test:db`. */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.db.test.ts"],
    globalSetup: ["src/server/db/testing.ts"],
  },
});
