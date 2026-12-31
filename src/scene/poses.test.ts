import { describe, expect, it } from "vitest";
import { CASE_HALF_WIDTH, FOV, cameraDistance, layoutFor, poseAt } from "./poses";

const SCREENS = [
  [360, 740],
  [390, 800],
  [768, 1024],
  [1024, 768],
  [1280, 900],
  [1440, 900],
  [1920, 1080],
  [640, 450],
] as const;

/** Meia largura e meia altura, em unidades da cena, do que a câmera vê no plano do relógio. */
function visible(width: number, height: number, progress: number) {
  const aspect = width / height;
  const pose = poseAt(progress, layoutFor(width, height));
  const halfHeight = cameraDistance(pose, aspect) * Math.tan((FOV * Math.PI) / 360);
  return { pose, halfHeight, halfWidth: halfHeight * aspect };
}

describe("enquadramento", () => {
  it("usa a disposição de celular em tela em pé e a de computador em tela deitada", () => {
    expect(layoutFor(390, 800)).toBe("tall");
    expect(layoutFor(768, 1024)).toBe("tall");
    expect(layoutFor(1024, 768)).toBe("wide");
    expect(layoutFor(1920, 1080)).toBe("wide");
    expect(layoutFor(640, 450)).toBe("short");
    expect(layoutFor(740, 360)).toBe("short");
  });

  it.each(SCREENS)("em %d × %d, a caixa e a coroa cabem na abertura e nas cores", (w, h) => {
    for (const progress of [0, 1]) {
      const { pose, halfWidth } = visible(w, h, progress);
      const center = pose.x * halfWidth;
      expect(center + CASE_HALF_WIDTH.right).toBeLessThanOrEqual(halfWidth);
      expect(center - CASE_HALF_WIDTH.left).toBeGreaterThanOrEqual(-halfWidth);
    }
  });

  it("dá a mesma pose para o mesmo progresso, indo ou voltando", () => {
    const forward = [0, 0.1, 0.2, 0.5, 1].map((p) => poseAt(p, "wide"));
    const backward = [1, 0.5, 0.2, 0.1, 0].map((p) => poseAt(p, "wide")).toReversed();
    expect(backward).toEqual(forward);
  });

  it("muda sem saltos ao longo da rolagem", () => {
    for (const layout of ["wide", "tall", "short"] as const) {
      let previous = poseAt(0, layout);
      for (let i = 1; i <= 1000; i++) {
        const current = poseAt(i / 1000, layout);
        for (const key of Object.keys(current) as (keyof typeof current)[]) {
          expect(Math.abs(current[key] - previous[key]), `${layout} ${key} em ${i}`).toBeLessThan(
            0.06,
          );
        }
        previous = current;
      }
    }
  });

  it("prende o progresso entre 0 e 1", () => {
    expect(poseAt(-1, "wide")).toEqual(poseAt(0, "wide"));
    expect(poseAt(2, "wide")).toEqual(poseAt(1, "wide"));
  });
});
