import { Mesh, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { createMaterials } from "./materials";
import { buildWatch } from "./watch";

/** Cada malha visível é um desenho. As que projetam sombra são desenhadas uma segunda vez. */
function draws(object: Object3D): number {
  if (!object.visible) return 0;
  const own = object instanceof Mesh ? (object.castShadow ? 2 : 1) : 0;
  return object.children.reduce((sum, child) => sum + draws(child), own);
}

describe("desenhos por quadro", async () => {
  const watch = await buildWatch(createMaterials());

  it.each([
    [0.02, 0],
    [0.5, 0.5],
    [1, 0],
    [1, 1],
  ])("com a caixa %d aberta e o relógio %d virado, são no máximo 70", (amount, turn) => {
    watch.setSeparation(amount, turn, "wide");
    expect(draws(watch.root)).toBeLessThanOrEqual(70);
  });

  it("com a caixa fechada, o que está atrás do mostrador não é desenhado", () => {
    watch.setSeparation(0, 0, "wide");
    expect(draws(watch.root)).toBeLessThanOrEqual(20);
  });
});
