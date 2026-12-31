import { describe, expect, it } from "vitest";
import { gearAngle } from "./angles";
import { ARBORS, GEARS, MESHES, pitchRadius, type GearId } from "./calibre";

const TURN = 2 * Math.PI;
const SAMPLES = 1000;

/** Sorteio com semente (mulberry32): o mesmo teste sorteia sempre os mesmos instantes. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const random = seededRandom(20261231);
const instants = Array.from({ length: SAMPLES }, () => random() * 70 * 3600);

/** Distância, em dentes, entre o centro do dente mais próximo e a direção dada. De 0 a 0,5. */
function teethFrom(gear: GearId, seconds: number, direction: number): number {
  const turns = (direction - gearAngle(gear, seconds)) / TURN;
  const teeth = turns * GEARS[gear].teeth;
  return teeth - Math.round(teeth);
}

describe.each(MESHES)("$driver e $driven", ({ driver, driven }) => {
  const a = ARBORS[GEARS[driver].arbor].position;
  const b = ARBORS[GEARS[driven].arbor].position;
  const towardDriven = Math.atan2(b.y - a.y, b.x - a.x);

  it(`o dente de uma encontra o vão da outra em ${SAMPLES} instantes`, () => {
    let worst = 0;
    for (const seconds of instants) {
      const tooth = teethFrom(driver, seconds, towardDriven);
      const facing = teethFrom(driven, seconds, towardDriven + Math.PI);
      // Giram em sentidos opostos, então as fases se somam. Meio dente de soma é dente contra vão.
      const sum = Math.abs(tooth + facing);
      worst = Math.max(worst, Math.abs(sum - 0.5));
    }
    expect(worst).toBeLessThan(1e-6);
  });

  it("andam a mesma distância na linha de contato, em sentidos opostos", () => {
    for (const seconds of instants.slice(0, 100)) {
      const later = seconds + 1;
      const arcA = (gearAngle(driver, later) - gearAngle(driver, seconds)) * pitchRadius(driver);
      const arcB = (gearAngle(driven, later) - gearAngle(driven, seconds)) * pitchRadius(driven);
      expect(arcA + arcB).toBeCloseTo(0, 8);
      expect(arcA).not.toBe(0);
    }
  });
});
