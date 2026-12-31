import { describe, expect, it } from "vitest";
import { escapeWheelAngle, gearAngle, leverAngle } from "./angles";
import {
  ARBORS,
  ESCAPEMENT,
  GEARS,
  MESHES,
  distance,
  outerRadius,
  pitchRadius,
  type GearId,
  type Point,
} from "./calibre";
import { escapeWheelOutline, gearOutline, palletOutlines } from "./outline";

const origin = { x: 0, y: 0 };

function place(outline: readonly Point[], at: Point, angle: number): Point[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return outline.map(({ x, y }) => ({ x: at.x + x * cos - y * sin, y: at.y + x * sin + y * cos }));
}

type Segment = readonly [Point, Point];

/** Lados do contorno que passam a menos de `reach` do centro dado. */
function edgesNear(outline: readonly Point[], center: Point, reach: number): Segment[] {
  return outline
    .map((point, i): Segment => [point, outline[(i + 1) % outline.length] ?? point])
    .filter(([a, b]) => Math.min(distance(a, center), distance(b, center)) < reach);
}

function cross(o: Point, a: Point, b: Point): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function intersects([a, b]: Segment, [c, d]: Segment): boolean {
  return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
}

function crossings(one: readonly Segment[], other: readonly Segment[]): number {
  return one.reduce((sum, edge) => sum + other.filter((o) => intersects(edge, o)).length, 0);
}

/** Instantes primos entre si com a batida, para cair em todas as fases do encaixe. */
const instants = Array.from({ length: 400 }, (_, i) => i * 8.6180339887);

describe.each(MESHES)("contornos de $driver e $driven", ({ driver, driven }) => {
  const a = ARBORS[GEARS[driver].arbor].position;
  const b = ARBORS[GEARS[driven].arbor].position;
  const outlineA = gearOutline(driver);
  const outlineB = gearOutline(driven);

  it("nenhum dente atravessa outro", () => {
    let total = 0;
    for (const seconds of instants) {
      const placedA = place(outlineA, a, gearAngle(driver, seconds));
      const placedB = place(outlineB, b, gearAngle(driven, seconds));
      total += crossings(
        edgesNear(placedA, b, outerRadius(driven)),
        edgesNear(placedB, a, outerRadius(driver)),
      );
    }
    expect(total).toBe(0);
  });

  it("os dentes entram de verdade no vão da vizinha", () => {
    const reach = (outline: readonly Point[]) =>
      Math.max(...outline.map((point) => distance(point, origin)));
    const overlap = reach(outlineA) + reach(outlineB) - distance(a, b);
    expect(overlap).toBeGreaterThan(GEARS[driver].module * 1.2);
  });
});

describe("roda", () => {
  it.each(Object.keys(GEARS) as GearId[])("%s tem o número de dentes do calibre", (id) => {
    const radii = gearOutline(id).map((point) => distance(point, origin));
    const pitch = pitchRadius(id);
    const rising = radii.filter((r, i) => r > pitch && (radii.at(i - 1) ?? 0) <= pitch);
    expect(rising).toHaveLength(GEARS[id].teeth);
    expect(Math.max(...radii)).toBeLessThanOrEqual(outerRadius(id) + 1e-12);
  });

  it("tem o centro de um dente no ângulo zero", () => {
    const tip = gearOutline("centerWheel").filter(
      (point) => distance(point, origin) > pitchRadius("centerWheel") && Math.abs(point.y) < 0.02,
    );
    const sum = tip.filter((point) => point.x > 0).reduce((total, point) => total + point.y, 0);
    expect(sum).toBeCloseTo(0, 9);
  });
});

describe("escape", () => {
  const wheel = escapeWheelOutline();
  const pallets = palletOutlines();
  const { palletPivot, wheelRadius } = ESCAPEMENT;
  const center = ARBORS.escape.position;

  const at = (seconds: number) => ({
    wheel: place(wheel, center, escapeWheelAngle(seconds)),
    pallets: pallets.map((pallet) => place(pallet, palletPivot, leverAngle(seconds))),
  });

  it("a âncora não atravessa a roda em nenhum momento da batida", () => {
    const steps = 400;
    for (let i = 0; i < steps; i++) {
      const placed = at((i / steps) * 0.25);
      for (const pallet of placed.pallets) {
        const edges = edgesNear(pallet, center, 1);
        const teeth = edgesNear(placed.wheel, palletPivot, 0.25);
        expect(crossings(teeth, edges), `batida em ${(i / steps) * 2}`).toBe(0);
      }
    }
  });

  it("parada, a roda encosta em um braço por vez", () => {
    const depth = (pallet: readonly Point[]) =>
      wheelRadius - Math.min(...pallet.map((point) => distance(point, center)));
    const [entry, exit] = at(0).pallets.map(depth);
    expect(entry).toBeGreaterThan(0.005);
    expect(exit).toBeLessThan(0);
    const [entryLater, exitLater] = at(0.125).pallets.map(depth);
    expect(entryLater).toBeLessThan(0);
    expect(exitLater).toBeGreaterThan(0.005);
  });
});
