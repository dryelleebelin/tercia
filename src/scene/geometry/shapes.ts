import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Path,
  Shape,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

export type Pair = readonly [number, number];

/** Junta geometrias do mesmo material para virarem um desenho só. */
export function merge(geometries: readonly BufferGeometry[]): BufferGeometry {
  const flat = geometries.map((geometry) => {
    const plain = geometry.index ? geometry.toNonIndexed() : geometry;
    plain.deleteAttribute("uv");
    return plain;
  });
  const merged = mergeGeometries(flat);
  for (const geometry of [...geometries, ...flat]) geometry.dispose();
  return merged;
}

/** Arredonda os cantos de um contorno fechado. */
function fillet(points: readonly Pair[], radius: number, steps = 6): Vector2[] {
  const corners = points.map(([x, y]) => new Vector2(x, y));
  return corners.flatMap((corner, i) => {
    // No eixo não há canto: arredondar abriria um furo no meio da peça.
    if (corner.x === 0) return [corner];
    const before = corners.at(i - 1) ?? corner;
    const after = corners[(i + 1) % corners.length] ?? corner;
    const reach = (to: Vector2) => Math.min(radius, corner.distanceTo(to) * 0.45);
    const start = corner.clone().lerp(before, reach(before) / corner.distanceTo(before));
    const end = corner.clone().lerp(after, reach(after) / corner.distanceTo(after));
    return Array.from({ length: steps + 1 }, (_, step) => {
      const t = step / steps;
      const a = start.clone().lerp(corner, t);
      const b = corner.clone().lerp(end, t);
      return a.lerp(b, t);
    });
  });
}

/** Peça torneada em volta do eixo z, a partir de um contorno fechado em `[raio, altura]`. */
export function turned(profile: readonly Pair[], radius = 0.02, segments = 160): BufferGeometry {
  const points = fillet(profile, radius);
  const [first] = points;
  if (first) points.push(first.clone());
  return new LatheGeometry(points, segments).rotateX(Math.PI / 2);
}

/** Disco ou eixo com o centro em `(x, y, z)`. */
export function pin(
  radius: number,
  height: number,
  x: number,
  y: number,
  z: number,
  segments = 40,
): BufferGeometry {
  return new CylinderGeometry(radius, radius, height, segments)
    .rotateX(Math.PI / 2)
    .translate(x, y, z);
}

export function shapeOf(points: readonly Pair[]): Shape {
  return new Shape(points.map(([x, y]) => new Vector2(x, y)));
}

export function circleHole(x: number, y: number, radius: number): Path {
  return new Path().absarc(x, y, radius, 0, Math.PI * 2, true);
}

/** Chapa com a espessura total `depth`, chanfro incluído, e o meio em `z`. */
export function plate(
  shape: Shape,
  depth: number,
  z: number,
  bevel = 0.006,
  curveSegments = 48,
): BufferGeometry {
  return new ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    // Sem isto o chanfro cresce para fora e a peça passa da medida.
    bevelOffset: -bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments,
  }).translate(0, 0, z - depth / 2 + bevel);
}

/** Curva fechada e suave que passa pelos pontos. */
export function smoothShape(points: readonly Pair[], samples = 72): Shape {
  const curve = new CatmullRomCurve3(
    points.map(([x, y]) => new Vector3(x, y, 0)),
    true,
    "centripetal",
  );
  return new Shape(
    curve
      .getPoints(samples)
      .slice(0, -1)
      .map(({ x, y }) => new Vector2(x, y)),
  );
}

/** Suaviza a luz nas curvas e mantém vivas as arestas acima do ângulo. */
export function softened(geometry: BufferGeometry, degrees = 32): BufferGeometry {
  const soft = toCreasedNormals(geometry, (degrees * Math.PI) / 180);
  if (soft !== geometry) geometry.dispose();
  return soft;
}

/** Superfície a partir de seções fechadas com o mesmo número de pontos. */
export function loft(sections: readonly (readonly (readonly number[])[])[]): BufferGeometry {
  const positions = sections.flat(2);
  const around = sections[0]?.length ?? 0;
  const index: number[] = [];
  for (let s = 0; s < sections.length - 1; s++) {
    for (let i = 0; i < around; i++) {
      const a = s * around + i;
      const b = s * around + ((i + 1) % around);
      index.push(a, a + around, b, b, a + around, b + around);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
