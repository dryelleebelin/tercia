import { describe, expect, it } from "vitest";
import { LABELS, placeLabels, type LabelId, type PlacedLabel, type Rect } from "./labels";
import { MOMENTS } from "./moments";
import { layoutFor, poseAt } from "./poses";
import { layerOutlines, type Outline } from "./projection";

/** Telas com o alto dos dois textos, em pixels, medido na página. */
const SCREENS = [
  { width: 360, height: 740, camadas: 448, balanco: 454 },
  { width: 390, height: 800, camadas: 510, balanco: 514 },
  { width: 768, height: 1024, camadas: 800, balanco: 830 },
  { width: 1024, height: 768, camadas: 491, balanco: 521 },
  { width: 1280, height: 900, camadas: 601, balanco: 630 },
  { width: 1440, height: 900, camadas: 587, balanco: 617 },
  { width: 1920, height: 1080, camadas: 778, balanco: 808 },
  { width: 640, height: 450, camadas: 183, balanco: 240 },
] as const;
type Screen = (typeof SCREENS)[number];

/** De costas, o mostrador encobre os ponteiros. */
const HIDDEN: Record<"camadas" | "balanco", LabelId[]> = { camadas: [], balanco: ["hands"] };

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Um retângulo toca um contorno convexo se nenhuma aresta de nenhum dos dois os separa. */
function touches(rect: Rect, outline: Outline): boolean {
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x + rect.width, y: rect.y + rect.height },
    { x: rect.x, y: rect.y + rect.height },
  ];
  const separated = (from: Outline, other: Outline) =>
    from.some((a, i) => {
      const b = from[(i + 1) % from.length] ?? a;
      return other.every((p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) <= 0);
    });
  return !separated(corners, outline) && !separated(outline, corners);
}

function blocks(moment: "camadas" | "balanco", screen: Screen): Rect[] {
  const { width, height } = screen;
  const top = screen[moment];
  const brand = { x: 0, y: 0, width: width < height ? 90 : 560, height: 58 };
  const pause = { x: width - 252, y: 8, width: 252, height: 50 };
  if (width < height) {
    return [
      brand,
      pause,
      { x: 18, y: top, width: Math.min(560, width - 36), height: height - top },
    ];
  }
  const column = Math.min(Math.max(430, Math.min(width * 0.27, 520)), width * 0.38);
  const margin = Math.min(40, Math.max(18, width * 0.032));
  const x = moment === "camadas" ? margin : width - margin - column;
  return [brand, pause, { x, y: top, width: column, height: height - top }];
}

function layout(moment: "camadas" | "balanco", screen: Screen) {
  const { width, height } = screen;
  const progress = MOMENTS.find(({ id }) => id === moment)?.at ?? 0;
  const font = width < 820 ? 14 : 17;
  const outlines = layerOutlines(poseAt(progress, layoutFor(width, height)), width, height);
  const obstacles = blocks(moment, screen);
  const sizes = Object.fromEntries(
    LABELS.map(({ id, text }) => [id, { width: text.length * font * 0.52, height: font * 1.4 }]),
  ) as Record<LabelId, { width: number; height: number }>;
  return {
    outlines,
    obstacles,
    placed: placeLabels({ outlines, obstacles, sizes, hidden: HIDDEN[moment], width, height }),
  };
}

describe.each(["camadas", "balanco"] as const)("etiquetas em %s", (moment) => {
  it.each(SCREENS)("cabem todas em $width × $height, sem cobrir nada", (screen) => {
    const { width, height } = screen;
    const { outlines, obstacles, placed } = layout(moment, screen);
    expect(placed.map(({ id }) => id).sort()).toEqual(
      LABELS.map(({ id }) => id)
        .filter((id) => !HIDDEN[moment].includes(id))
        .sort(),
    );
    for (const label of placed) {
      const { box } = label;
      expect(box.x, label.id).toBeGreaterThanOrEqual(0);
      expect(box.y, label.id).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, label.id).toBeLessThanOrEqual(width);
      expect(box.y + box.height, label.id).toBeLessThanOrEqual(height);
      for (const block of obstacles) expect(overlaps(box, block), label.id).toBe(false);
      for (const [layer, outline] of Object.entries(outlines)) {
        expect(touches(box, outline), `${label.id} sobre ${layer}`).toBe(false);
      }
      for (const other of placed) {
        if (other === label) continue;
        expect(overlaps(box, other.box), `${label.id} e ${other.id}`).toBe(false);
        expect(overlaps(lineBox(other), box), `linha de ${other.id} em ${label.id}`).toBe(false);
      }
      for (const block of obstacles) expect(overlaps(lineBox(label), block)).toBe(false);
    }
  });
});

function lineBox({ line }: PlacedLabel): Rect {
  const top = Math.min(line.from, line.to);
  return { x: line.x - 1, y: top, width: 2, height: Math.abs(line.to - line.from) };
}

it("sem espaço nenhum, prefere esconder a etiqueta a cobrir o texto", () => {
  const { outlines } = layout("camadas", SCREENS[4]);
  const sizes = Object.fromEntries(
    LABELS.map(({ id }) => [id, { width: 100, height: 24 }]),
  ) as Parameters<typeof placeLabels>[0]["sizes"];
  const everything = [{ x: 0, y: 0, width: 1280, height: 900 }];
  expect(
    placeLabels({ outlines, sizes, hidden: [], obstacles: everything, width: 1280, height: 900 }),
  ).toEqual([]);
});
