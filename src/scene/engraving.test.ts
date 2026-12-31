import { describe, expect, it } from "vitest";
import { ENGRAVING, engravingArc, glyphPlacements } from "./engraving";
import { ENGRAVED_POSES } from "./poses";

describe("gravação no rotor", () => {
  it("cabe na largura da massa do rotor, que vai de 1,24 a 1,6", () => {
    expect(ENGRAVING.radius).toBeLessThan(1.6);
    expect(ENGRAVING.radius - ENGRAVING.size).toBeGreaterThan(1.24);
  });

  it("distribui as letras em volta do ponto mais baixo, na ordem de leitura", () => {
    const glyphs = glyphPlacements([0.2, 0.1, 0.2]);
    expect(glyphs.map(({ angle }) => Math.sign(Math.round(angle * 1e6)))).toEqual([-1, 0, 1]);
    expect(glyphs[0]?.angle).toBeCloseTo(-(glyphs[2]?.angle ?? 0), 9);
    // O arco percorrido tem o comprimento das letras.
    const span = (glyphs[2]?.angle ?? 0) - (glyphs[0]?.angle ?? 0);
    expect(span * ENGRAVING.radius).toBeCloseTo(0.3, 9);
  });

  it.each(["wide", "short", "tall"] as const)(
    "em %s, o arco se lê da esquerda para a direita, por baixo",
    (layout) => {
      const points = engravingArc(ENGRAVED_POSES[layout]);
      const first = points[0];
      const last = points.at(-1);
      const middle = points[(points.length - 1) / 2];
      if (!first || !last || !middle) throw new Error("Falta o arco.");
      expect(first.x).toBeLessThan(middle.x);
      expect(middle.x).toBeLessThan(last.x);
      expect(middle.y).toBeGreaterThan(first.y);
      expect(middle.y).toBeGreaterThan(last.y);
    },
  );
});
