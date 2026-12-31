import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint();

async function restrictedImports(code: string, filePath: string): Promise<number> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).filter((m) => m.ruleId === "no-restricted-imports").length;
}

describe("fronteira do domínio", () => {
  it.each(["@/scene/gears", "../../server/db", "@/islands/Reservation", "three", "react"])(
    "impede que src/domain importe %s",
    async (path) => {
      const code = `import { x } from "${path}";\nexport const y = x;\n`;
      expect(await restrictedImports(code, "src/domain/calibre/example.ts")).toBe(1);
    },
  );

  it("permite importar dentro do próprio domínio", async () => {
    const code = `import { x } from "../calibre/axes";\nexport const y = x;\n`;
    expect(await restrictedImports(code, "src/domain/reservation/example.ts")).toBe(0);
  });

  it("deixa a cena usar o Three.js", async () => {
    const code = `import { x } from "three";\nexport const y = x;\n`;
    expect(await restrictedImports(code, "src/scene/example.ts")).toBe(0);
  });
}, 30_000);
