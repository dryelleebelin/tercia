import { describe, expect, it } from "vitest";
import {
  arborAngle,
  balanceAngle,
  escapeWheelAngle,
  gearAngle,
  handAngles,
  leverAngle,
} from "./angles";
import { ARBORS, BALANCE, ESCAPEMENT, GEARS, type ArborId, type GearId } from "./calibre";

const TURN = 2 * Math.PI;
const arborIds = Object.keys(ARBORS) as ArborId[];
const at = (h: number, m: number, s: number) => h * 3600 + m * 60 + s;

/** Distância angular entre dois ângulos, sem contar voltas inteiras. */
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe("ângulo dos eixos", () => {
  // Radianos no sentido matemático: positivo é anti-horário, visto de frente.
  it.each<[ArborId, number]>([
    ["barrel", 0.125],
    ["center", -1],
    ["third", 8],
    ["seconds", -60],
    ["escape", 720],
    ["hour", -1 / 12],
  ])("depois de 3.600 s, o eixo %s andou %d voltas", (arbor, turns) => {
    expect((arborAngle(arbor, 3600) - arborAngle(arbor, 0)) / TURN).toBeCloseTo(turns, 9);
  });

  it("em 70 horas, o tambor dá 8,75 voltas", () => {
    expect(arborAngle("barrel", 70 * 3600) / TURN).toBeCloseTo(8.75, 9);
  });

  it("nenhum eixo salta quando o dia vira", () => {
    for (const arbor of arborIds) {
      expect(apart(arborAngle(arbor, 86_400), arborAngle(arbor, 0)), arbor).toBeLessThan(1e-6);
    }
  });
});

describe("ponteiros", () => {
  it("marcam 10:08:42,5", () => {
    const hands = handAngles(at(10, 8, 42.5));
    expect(hands.hours).toBeCloseTo(304.354, 3);
    expect(hands.minutes).toBeCloseTo(52.25, 6);
    expect(hands.seconds).toBeCloseTo(255, 6);
  });

  it.each([0, at(12, 0, 0), at(24, 0, 0)])("apontam os três para o 12 em %d s", (seconds) => {
    const hands = handAngles(seconds);
    for (const degrees of Object.values(hands)) {
      expect(apart((degrees * Math.PI) / 180, 0)).toBeLessThan(1e-6);
    }
  });

  it("ficam sempre entre 0 e 360 graus", () => {
    for (const seconds of [-1, 0, 1, 43_199.9, 86_399.9, 90_000]) {
      for (const degrees of Object.values(handAngles(seconds))) {
        expect(degrees).toBeGreaterThanOrEqual(0);
        expect(degrees).toBeLessThan(360);
      }
    }
  });
});

describe("batida", () => {
  const beat = 1 / 8;

  it("cada batida avança 0,75 grau no ponteiro dos segundos e 1/40 de volta no escape", () => {
    for (let n = 0; n < 20; n++) {
      const hands = handAngles((n + 1) * beat).seconds - handAngles(n * beat).seconds;
      expect(hands).toBeCloseTo(0.75, 9);
      const escape = arborAngle("escape", (n + 1) * beat) - arborAngle("escape", n * beat);
      expect(escape / TURN).toBeCloseTo(1 / 40, 12);
    }
  });

  it("o mecanismo fica parado entre uma batida e outra", () => {
    expect(arborAngle("escape", 10 + beat * 0.1)).toBe(arborAngle("escape", 10));
    expect(arborAngle("escape", 10 + beat * 0.6)).toBe(arborAngle("escape", 10));
  });

  it("nenhum eixo volta para trás durante a batida", () => {
    let previous = arborAngle("escape", 0);
    for (let i = 1; i <= 1000; i++) {
      const current = arborAngle("escape", i / 1000);
      expect(current).toBeGreaterThanOrEqual(previous);
      previous = current;
    }
  });

  it("o balanço cruza o centro uma vez por batida, enquanto a âncora troca de lado", () => {
    for (let n = 0; n < 16; n++) {
      const samples = Array.from({ length: 1000 }, (_, i) => (n + (i + 0.5) / 1000) * beat);
      const crossings = samples.filter(
        (t) => Math.sign(balanceAngle(t)) !== Math.sign(balanceAngle(t + beat / 1000)),
      );
      expect(crossings).toHaveLength(1);
      expect(Math.abs(leverAngle(crossings[0] ?? 0))).toBeLessThan(ESCAPEMENT.lift);
    }
  });

  it("o balanço faz quatro oscilações por segundo, com a amplitude do calibre", () => {
    const samples = Array.from({ length: 4000 }, (_, i) => i / 4000);
    expect(Math.max(...samples.map(balanceAngle))).toBeCloseTo(BALANCE.amplitude, 4);
    for (const t of samples.slice(0, 50)) {
      expect(balanceAngle(t + 0.25)).toBeCloseTo(balanceAngle(t), 9);
    }
  });

  it("a âncora troca de lado a cada batida", () => {
    const rest = leverAngle(0);
    expect(Math.abs(rest)).toBeCloseTo(ESCAPEMENT.lift, 12);
    expect(leverAngle(beat)).toBeCloseTo(-rest, 12);
    expect(leverAngle(2 * beat)).toBeCloseTo(rest, 12);
  });

  it("um dente do escape descansa ora num braço da âncora, ora no outro", () => {
    const { palletPivot, palletSpan, wheelTeeth } = ESCAPEMENT;
    const { position } = ARBORS.escape;
    const axis = Math.atan2(palletPivot.y - position.y, palletPivot.x - position.x);
    const step = TURN / wheelTeeth;
    const toTooth = (direction: number, seconds: number) => {
      const turns = (direction - escapeWheelAngle(seconds)) / step;
      return Math.abs(turns - Math.round(turns));
    };
    for (let n = 0; n < 40; n++) {
      const entry = axis - palletSpan / 2;
      const exit = axis + palletSpan / 2;
      const [holding, free] = n % 2 === 0 ? [entry, exit] : [exit, entry];
      expect(toTooth(holding, n * beat)).toBeCloseTo(0, 6);
      expect(toTooth(free, n * beat)).toBeCloseTo(0.5, 6);
    }
  });
});

describe("montagem das rodas", () => {
  it("cada roda gira junto com o seu eixo", () => {
    for (const id of Object.keys(GEARS) as GearId[]) {
      const turned = gearAngle(id, 1234.5) - gearAngle(id, 0);
      const arbor = GEARS[id].arbor;
      expect(turned).toBeCloseTo(arborAngle(arbor, 1234.5) - arborAngle(arbor, 0), 6);
    }
  });
});
