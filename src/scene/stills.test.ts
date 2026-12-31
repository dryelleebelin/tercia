import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DIAL_IDS } from "@/domain/dial/dials";
import { MOMENTS } from "./moments";
import { layoutFor, poseAt } from "./poses";
import { projector } from "./projection";
import {
  STILL_IDS,
  imageSize,
  stillPath,
  stillPlacement,
  stillSizes,
  stillSources,
  stillStyles,
  type StillBox,
} from "./stills";

/** O centro do relógio está no meio da caixa, que tem 6 por 4 unidades. */
const box: StillBox = { left: -3, top: -2, width: 6, height: 4 };

/** Faz a conta do CSS para um tamanho de tela. */
function solve(css: string, width: number, height: number): number {
  const expression = css
    .replaceAll("calc", "")
    .replaceAll("min(", "Math.min(")
    .replaceAll("max(", "Math.max(")
    .replace(/(-?[\d.]+)cqw/g, (_, n: string) => String((Number(n) * width) / 100))
    .replace(/(-?[\d.]+)cqh/g, (_, n: string) => String((Number(n) * height) / 100));
  if (!/^[\d\s.,()+*/\-Mathminx]+$/.test(expression)) throw new Error(expression);
  return Function(`return ${expression}`)() as number;
}

describe("posição das imagens prontas", () => {
  it.each([
    [1280, 900],
    [1920, 1080],
    [1024, 768],
    [390, 800],
    [768, 1024],
    [640, 450],
  ])("acompanha a cena em %d × %d", (width, height) => {
    const layout = layoutFor(width, height);
    for (const { at } of MOMENTS) {
      const pose = poseAt(at, layout);
      const project = projector(pose, width, height);
      const center = project(0, 0, 0);
      // Uma unidade na altura do centro do relógio.
      const flat = projector({ ...pose, yaw: 0, pitch: 0, roll: 0 }, width, height);
      const unit = flat(1, 0, 0).x - flat(0, 0, 0).x;

      const css = stillPlacement(pose, box);
      expect(solve(css.width, width, height)).toBeCloseTo(6 * unit, 1);
      expect(solve(css.left, width, height)).toBeCloseTo(center.x - 3 * unit, 1);
      expect(solve(css.top, width, height)).toBeCloseTo(center.y - 2 * unit, 1);
    }
  });

  it("dá o nome do arquivo por formato, momento, cor e largura", () => {
    expect(stillPath("tall", "camadas", "ceu", 800)).toBe("/relogio/tall-camadas-ceu-800.webp");
  });

  it("diz ao navegador que largura a imagem terá", () => {
    const pose = poseAt(0, "wide");
    expect(stillSizes(pose, box)).toBe("min(70.588vw, 100vh)");
  });

  it("guarda a proporção da caixa em pixels inteiros", () => {
    expect(imageSize(box, 900)).toEqual({ width: 900, height: 600 });
  });

  it("oferece a foto em pé, a baixa e a deitada, nesta ordem", () => {
    const [tall, short, wide] = stillSources("balanco", "giz");
    expect(tall?.srcset).toBe(
      "/relogio/tall-balanco-giz-500.webp 500w, /relogio/tall-balanco-giz-1000.webp 1000w",
    );
    expect(short?.srcset).toBe(wide?.srcset);
    expect(short?.sizes).not.toBe(wide?.sizes);
    expect(wide?.media).toBeUndefined();
  });

  it("tem regra para cada momento nas três disposições", () => {
    const css = stillStyles((id) => `[data-at="${id}"]`);
    for (const { id } of MOMENTS) expect(css.split(`[data-at="${id}"]`)).toHaveLength(4);
  });

  it("tem todos os arquivos que a página pode pedir", () => {
    const files = STILL_IDS.flatMap((id) =>
      DIAL_IDS.flatMap((dial) =>
        stillSources(id, dial).flatMap(({ srcset }) =>
          srcset.split(", ").map((entry) => entry.replace(/ \d+w$/, "")),
        ),
      ),
    );
    expect(new Set(files).size).toBe(96);
    expect(files.filter((file) => !existsSync(`public${file}`))).toEqual([]);
  });
});
