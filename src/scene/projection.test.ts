import { Group, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { FOV, cameraDistance, layoutFor, poseAt } from "./poses";
import { layerOutlines, projector } from "./projection";
import { MOMENTS } from "./moments";

/** A mesma conta feita pelo three, como a cena faz. */
function throughThree(progress: number, width: number, height: number) {
  const aspect = width / height;
  const pose = poseAt(progress, layoutFor(width, height));
  const distance = cameraDistance(pose, aspect);
  const halfHeight = distance * Math.tan((FOV * Math.PI) / 360);
  const root = new Group();
  root.position.set(pose.x * halfHeight * aspect, pose.y * halfHeight, 0);
  root.rotation.set(pose.pitch, pose.yaw, pose.roll);
  root.updateMatrixWorld();
  const camera = new PerspectiveCamera(FOV, aspect, 0.1, 200);
  camera.position.z = distance;
  camera.updateMatrixWorld();
  return (x: number, y: number, z: number) => {
    const point = new Vector3(x, y, z).applyMatrix4(root.matrixWorld).project(camera);
    return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
  };
}

describe("projeção", () => {
  it("cai no mesmo pixel que a câmera da cena", () => {
    for (const { at } of MOMENTS) {
      for (const [width, height] of [
        [1280, 900],
        [390, 800],
      ] as const) {
        const ours = projector(poseAt(at, layoutFor(width, height)), width, height);
        const theirs = throughThree(at, width, height);
        for (const [x, y, z] of [
          [0, 0, 0],
          [1.7, -0.4, 2.5],
          [-2, 2.5, -2.2],
        ] as const) {
          expect(ours(x, y, z).x).toBeCloseTo(theirs(x, y, z).x, 6);
          expect(ours(x, y, z).y).toBeCloseTo(theirs(x, y, z).y, 6);
        }
      }
    }
  });

  it("dá o contorno convexo de cada camada", () => {
    const outlines = layerOutlines(poseAt(0.5, "wide"), 1280, 900);
    for (const outline of Object.values(outlines)) {
      expect(outline.length).toBeGreaterThan(5);
      outline.forEach((b, i) => {
        const a = outline.at(i - 1) ?? b;
        const c = outline[(i + 1) % outline.length] ?? b;
        expect((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)).toBeGreaterThan(0);
      });
    }
  });
});
