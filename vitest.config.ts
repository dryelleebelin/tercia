import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts"],
    // Precisam de um PostgreSQL de verdade e rodam em `npm run test:db`.
    exclude: ["**/*.db.test.ts", "node_modules/**"],
    coverage: {
      provider: "v8",
      include: [
        "src/domain/**/*.ts",
        "src/drawing/**/*.ts",
        "src/scene/{poses,layers,moments,projection,labels}.ts",
      ],
      reporter: ["text", "html"],
      thresholds: { lines: 90, functions: 90, statements: 90, branches: 90 },
    },
  },
});
