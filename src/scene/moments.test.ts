import { describe, expect, it } from "vitest";
import { MOMENTS, momentAt, presence, snap } from "./moments";
import { poseAt } from "./poses";

describe("momentos", () => {
  it("são cinco, na ordem da página", () => {
    expect(MOMENTS.map(({ id }) => id)).toEqual([
      "abertura",
      "mostrador",
      "camadas",
      "balanco",
      "cores",
    ]);
  });

  it("no ponto de cada um, só o texto dele aparece", () => {
    for (const { id, at } of MOMENTS) {
      for (const other of MOMENTS) {
        expect(presence(other.id, at), `${other.id} em ${id}`).toBe(other.id === id ? 1 : 0);
      }
    }
  });

  it("nunca há dois textos visíveis ao mesmo tempo", () => {
    for (let i = 0; i <= 2000; i++) {
      const visible = MOMENTS.filter(({ id }) => presence(id, i / 2000) > 0);
      expect(visible.length, `em ${i / 2000}`).toBeLessThanOrEqual(1);
    }
  });

  it("o relógio está parado no ponto de cada momento", () => {
    for (const { at } of MOMENTS) {
      for (const layout of ["wide", "tall"] as const) {
        const nearby = Math.max(0, at - 0.005);
        expect(poseAt(at, layout)).toEqual(poseAt(nearby, layout));
      }
    }
  });

  it("o momento atual muda uma vez entre cada par", () => {
    const seen = Array.from({ length: 1001 }, (_, i) => momentAt(i / 1000));
    const changes = seen.filter((id, i) => i > 0 && id !== seen[i - 1]);
    expect(changes).toEqual(["mostrador", "camadas", "balanco", "cores"]);
  });

  it("sem movimento, cada ponto da rolagem cai em uma das cinco poses", () => {
    const stops = new Set(Array.from({ length: 1001 }, (_, i) => snap(i / 1000)));
    expect([...stops]).toEqual(MOMENTS.map(({ at }) => at));
  });
});
