import { describe, expect, it } from "vitest";
import { gearAngle } from "@/domain/calibre/angles";
import {
  ARBORS,
  BALANCE,
  GEARS,
  distance,
  type ArborId,
  type GearId,
} from "@/domain/calibre/calibre";
import { WHEELS, balanceTurn, caption, escapeTurn, gearTurn, gears, neighbors } from "./calibre";

const ids = WHEELS.map(({ arbor }) => arbor);

describe("desenho do calibre", () => {
  it("desenha as doze rodas do modelo, da platina para o mostrador", () => {
    expect(gears.map(({ id }) => id).sort()).toEqual(Object.keys(GEARS).sort());
    const heights = gears.map(({ id }) => GEARS[id].z);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
  });

  it("põe cada roda no eixo dela, com o y para baixo do SVG", () => {
    for (const { id, x, y } of gears) {
      const { position } = ARBORS[GEARS[id].arbor];
      expect(x).toBeCloseTo(position.x * 100, 1);
      expect(y).toBeCloseTo(-position.y * 100, 1);
    }
  });

  it("os círculos primitivos de um par se tocam", () => {
    const find = (id: GearId) => {
      const gear = gears.find((one) => one.id === id);
      if (!gear) throw new Error(id);
      return gear;
    };
    const pairs = [
      ["barrelWheel", "centerPinion"],
      ["centerWheel", "thirdPinion"],
      ["thirdWheel", "secondsPinion"],
      ["secondsWheel", "escapePinion"],
    ] as const;
    for (const [a, b] of pairs) {
      const gap = distance(find(a), find(b)) - find(a).pitch - find(b).pitch;
      expect(Math.abs(gap)).toBeLessThan(0.1);
    }
  });

  it("fecha cada contorno e desenha todos os dentes", () => {
    for (const { id, path } of gears) {
      expect(path).toMatch(/^M[^M]+z$/);
      expect((path.match(/l/g)?.length ?? 0) + 1).toBe(GEARS[id].teeth * 8);
    }
  });

  it("gira pelo calibre, no sentido do SVG", () => {
    for (const seconds of [0, 1234.5, 36_522]) {
      for (const { id } of gears) {
        expect(gearTurn(id, seconds)).toBeCloseTo((-gearAngle(id, seconds) * 180) / Math.PI, 6);
      }
    }
    expect(escapeTurn(3600) - escapeTurn(0)).toBeCloseTo(-720 * 360, 4);
    const most = (BALANCE.amplitude * 180) / Math.PI;
    expect(Math.abs(balanceTurn(12.34))).toBeLessThanOrEqual(most);
  });
});

describe("legenda", () => {
  it("diz dentes e voltas por hora de cada roda", () => {
    const table = Object.fromEntries(
      WHEELS.map(({ arbor, teeth, pinion, turns }) => [arbor, [teeth, pinion, turns]]),
    );
    expect(table).toEqual({
      barrel: [96, undefined, "0,125"],
      center: [80, 12, "1"],
      third: [75, 10, "8"],
      seconds: [84, 10, "60"],
      escape: [20, 7, "720"],
      motion: [36, 10, "0,333"],
      hour: [40, undefined, "0,083"],
    });
  });

  it("descreve a roda, o sentido e as vizinhas em uma frase", () => {
    expect(caption("center")).toBe(
      "Roda do centro: 80 dentes e pinhão de 12. Dá 1 volta por hora, no sentido horário. Engrena com o tambor, a terceira roda e a roda de minutaria.",
    );
    expect(caption("barrel")).toBe(
      "Tambor: 96 dentes. Dá 0,125 volta por hora, no sentido anti-horário. Engrena com a roda do centro.",
    );
    expect(caption("escape")).toBe(
      "Roda de escape: 20 dentes e pinhão de 7. Dá 720 voltas por hora, no sentido anti-horário. Engrena com a roda dos segundos.",
    );
  });

  it("vizinha é recíproca, e vizinhas giram para lados opostos", () => {
    const direction = (id: ArborId) => WHEELS.find(({ arbor }) => arbor === id)?.clockwise;
    for (const id of ids) {
      expect(neighbors(id).length).toBeGreaterThan(0);
      for (const other of neighbors(id)) {
        expect(neighbors(other)).toContain(id);
        expect(direction(other)).toBe(!direction(id));
      }
    }
  });
});
