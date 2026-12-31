import { describe, expect, it } from "vitest";
import {
  ARBORS,
  ARBOR_RADIUS,
  BALANCE,
  ESCAPEMENT,
  GEARS,
  LEVEL_THICKNESS,
  MESHES,
  arborSpan,
  distance,
  outerRadius,
  pitchRadius,
  turnsPerHour,
  type ArborId,
  type GearId,
} from "./calibre";

const gearIds = Object.keys(GEARS) as GearId[];
const arborIds = Object.keys(ARBORS) as ArborId[];
const meshNames = MESHES.map((mesh) => ({ ...mesh, name: `${mesh.driver} → ${mesh.driven}` }));

describe("relações do calibre", () => {
  // Positivo é horário, visto de frente.
  it.each<[ArborId, number]>([
    ["barrel", -0.125],
    ["center", 1],
    ["third", -8],
    ["seconds", 60],
    ["escape", -720],
    ["hour", 1 / 12],
  ])("o eixo %s dá %d voltas por hora", (arbor, expected) => {
    expect(turnsPerHour(arbor)).toBeCloseTo(expected, 12);
  });

  it("dá 70 horas de corda com 8,75 voltas do tambor", () => {
    expect(Math.abs(turnsPerHour("barrel")) * 70).toBe(8.75);
  });

  it.each(meshNames)("$name giram em sentidos opostos", ({ driver, driven }) => {
    const a = turnsPerHour(GEARS[driver].arbor);
    const b = turnsPerHour(GEARS[driven].arbor);
    expect(Math.sign(a)).toBe(-Math.sign(b));
  });
});

describe("posições", () => {
  it.each(meshNames)("$name se tocam no raio primitivo", ({ driver, driven }) => {
    const between = distance(
      ARBORS[GEARS[driver].arbor].position,
      ARBORS[GEARS[driven].arbor].position,
    );
    expect(Math.abs(between - pitchRadius(driver) - pitchRadius(driven))).toBeLessThan(0.0002);
  });

  it.each(meshNames)("$name têm o mesmo módulo e a mesma altura", ({ driver, driven }) => {
    expect(GEARS[driver].module).toBe(GEARS[driven].module);
    expect(GEARS[driver].z).toBe(GEARS[driven].z);
  });

  it("cada par tem uma altura própria", () => {
    const heights = [...MESHES.map((mesh) => GEARS[mesh.driver].z), ESCAPEMENT.z, BALANCE.z];
    const sorted = heights.toSorted((a, b) => b - a);
    sorted.slice(1).forEach((z, i) => {
      expect((sorted[i] ?? NaN) - z).toBeGreaterThan(LEVEL_THICKNESS);
    });
  });

  it("nenhum eixo atravessa uma roda que não é dele", () => {
    const collisions: string[] = [];
    for (const arbor of arborIds) {
      const [back, front] = arborSpan(arbor);
      for (const gear of gearIds) {
        const own = ARBORS[GEARS[gear].arbor].position;
        const between = distance(ARBORS[arbor].position, own);
        // O eixo das horas envolve o do centro.
        if (between === 0) continue;
        const { z } = GEARS[gear];
        const sameHeight = z + LEVEL_THICKNESS / 2 > back && z - LEVEL_THICKNESS / 2 < front;
        const meshes = MESHES.some(
          (m) =>
            (m.driver === gear && GEARS[m.driven].arbor === arbor) ||
            (m.driven === gear && GEARS[m.driver].arbor === arbor),
        );
        if (sameHeight && !meshes && between < outerRadius(gear) + ARBOR_RADIUS)
          collisions.push(`${arbor} atravessa ${gear}`);
      }
    }
    expect(collisions).toEqual([]);
  });

  it("o eixo de escape não chega ao nível da roda do centro nem ao do balanço", () => {
    const [back, front] = arborSpan("escape");
    expect(front).toBeLessThan(GEARS.centerWheel.z - LEVEL_THICKNESS / 2);
    expect(back).toBeGreaterThan(BALANCE.z + LEVEL_THICKNESS / 2);
  });

  it("o eixo dos segundos passa ao lado do balanço", () => {
    const between = distance(ARBORS.seconds.position, BALANCE.position);
    expect(between).toBeGreaterThan(BALANCE.outerRadius + ARBOR_RADIUS);
  });
});

describe("escape e balanço", () => {
  it("bate 28.800 vezes por hora", () => {
    expect(BALANCE.oscillationsPerSecond * 2 * 3600).toBe(28_800);
  });

  it("solta meio dente do escape a cada batida", () => {
    const turnsPerBeat = Math.abs(turnsPerHour("escape")) / 28_800;
    expect(turnsPerBeat).toBeCloseTo(1 / 40, 12);
    expect(turnsPerBeat * ESCAPEMENT.wheelTeeth).toBeCloseTo(0.5, 12);
  });

  it("põe a âncora na linha entre o escape e o balanço, sem encostar em nenhum dos dois", () => {
    const { palletPivot, wheelRadius } = ESCAPEMENT;
    const toEscape = distance(palletPivot, ARBORS.escape.position);
    const toBalance = distance(palletPivot, BALANCE.position);
    const total = distance(ARBORS.escape.position, BALANCE.position);
    expect(toEscape + toBalance).toBeCloseTo(total, 12);
    expect(toEscape).toBeGreaterThan(wheelRadius + ARBOR_RADIUS);
    expect(toBalance).toBeGreaterThan(BALANCE.rollerRadius + ARBOR_RADIUS);
  });
});
