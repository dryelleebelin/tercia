import { Box3, Vector3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { CASE_RADIUS, bezel, caseMiddle, crystal } from "./geometry/case";
import { balance, plateParts, rotorParts, trainParts } from "./geometry/movement";
import { LAYER_IDS, LAYER_Z, layerOffset, type LayerId } from "./layers";

const MM_PER_UNIT = 19 / CASE_RADIUS;

function extent(layer: LayerId, geometries: readonly BufferGeometry[]) {
  const box = new Box3();
  for (const geometry of geometries) {
    geometry.computeBoundingBox();
    if (geometry.boundingBox) box.union(geometry.boundingBox);
  }
  return { back: box.min.z + LAYER_Z[layer], front: box.max.z + LAYER_Z[layer] };
}

describe("caixa fechada", () => {
  const rotor = extent("rotor", Object.values(rotorParts()));
  const plate = extent("plate", Object.values(plateParts()));

  it("mede 9,4 mm do vidro ao fundo", () => {
    const front = extent("crystal", [crystal()]).front;
    const back = Math.min(rotor.back, extent("case", [caseMiddle()]).back);
    expect((front - back) * MM_PER_UNIT).toBeCloseTo(9.4, 1);
  });

  it("o rotor gira atrás da platina sem encostar nela", () => {
    expect(rotor.front).toBeLessThan(plate.back);
  });

  it("o mecanismo cabe entre o mostrador e o fundo", () => {
    const train = [...trainParts()].flatMap(({ brass, steel }) =>
      [brass, steel].filter((g) => !!g),
    );
    expect(extent("train", train).front).toBeLessThan(extent("bezel", [bezel()]).front);
    expect(extent("balance", Object.values(balance())).back).toBeGreaterThan(rotor.front);
  });
});

describe("separação", () => {
  const order = [...LAYER_IDS];
  const place = (layer: LayerId, turn: number) =>
    LAYER_Z[layer] + layerOffset(layer, 1, turn, "wide");

  it("fechada, nenhuma camada sai do lugar", () => {
    for (const layer of order) expect(layerOffset(layer, 0, 0, "wide")).toBeCloseTo(0, 12);
  });

  it.each(["wide", "tall"] as const)("em %s, as camadas nunca trocam de ordem", (layout) => {
    const stack: LayerId[] = ["crystal", "bezel", "hands", "dial", "train", "balance", "plate"];
    stack.push("rotor");
    for (let i = 0; i <= 100; i++) {
      for (const turn of [0, 0.5, 1]) {
        const offsets = stack.map((layer) => layerOffset(layer, i / 100, turn, layout));
        offsets.slice(1).forEach((offset, n) => {
          expect(offset, `${stack[n + 1]} em ${i}%`).toBeLessThanOrEqual((offsets[n] ?? 0) + 1e-9);
        });
      }
    }
  });

  it("aberta, há espaço visível entre uma camada e a seguinte", () => {
    const stack: LayerId[] = ["crystal", "bezel", "hands", "dial", "train", "balance", "plate"];
    stack.slice(1).forEach((layer, n) => {
      for (const turn of [0, 1]) {
        const gap = place(stack[n] ?? "crystal", turn) - place(layer, turn);
        expect(gap, layer).toBeGreaterThan(0.45);
      }
    });
  });

  it("a caixa passa por fora do mecanismo", () => {
    const inner = new Box3().setFromPoints([new Vector3()]);
    for (const geometry of [...Object.values(plateParts()), ...Object.values(rotorParts())]) {
      geometry.computeBoundingBox();
      if (geometry.boundingBox) inner.union(geometry.boundingBox);
    }
    const body = caseMiddle().getAttribute("position");
    let opening = Infinity;
    for (let i = 0; i < body.count; i++) {
      opening = Math.min(opening, Math.hypot(body.getX(i), body.getY(i)));
    }
    expect(inner.max.x).toBeLessThan(opening);
  });
});
