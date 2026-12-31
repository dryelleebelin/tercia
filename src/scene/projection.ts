/**
 * Onde cada camada aparece na tela. Faz a mesma conta da câmera sem carregar o three, para a página
 * posicionar as etiquetas antes da cena, ou sem ela.
 */
import { ARBORS, BALANCE, GEARS, outerRadius, type GearId } from "@/domain/calibre/calibre";
import { layerOffset, type LayerId } from "./layers";
import { FOV, cameraDistance, layoutFor, type Pose } from "./poses";

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

/** Contorno convexo, em pixels. */
export type Outline = readonly ScreenPoint[];

type Point3 = readonly [x: number, y: number, z: number];

export function projector(pose: Pose, width: number, height: number) {
  const aspect = width / height;
  const distance = cameraDistance(pose, aspect);
  const halfHeight = distance * Math.tan((FOV * Math.PI) / 360);
  const focal = height / 2 / Math.tan((FOV * Math.PI) / 360);
  const [sinX, cosX] = [Math.sin(pose.pitch), Math.cos(pose.pitch)];
  const [sinY, cosY] = [Math.sin(pose.yaw), Math.cos(pose.yaw)];
  const [sinZ, cosZ] = [Math.sin(pose.roll), Math.cos(pose.roll)];

  return (x: number, y: number, z: number): ScreenPoint => {
    // A mesma ordem de giros da cena: no plano, de lado e para a frente.
    const x1 = x * cosZ - y * sinZ;
    const y1 = x * sinZ + y * cosZ;
    const x2 = x1 * cosY + z * sinY;
    const z2 = -x1 * sinY + z * cosY;
    const y3 = y1 * cosX - z2 * sinX;
    const z3 = y1 * sinX + z2 * cosX;
    const depth = distance - z3;
    return {
      x: width / 2 + ((x2 + pose.x * halfHeight * aspect) * focal) / depth,
      y: height / 2 - ((y3 + pose.y * halfHeight) * focal) / depth,
    };
  };
}

function arc(
  radius: number,
  z: number,
  { x = 0, y = 0, from = 0, to = Math.PI * 2 } = {},
): Point3[] {
  const steps = 40;
  return Array.from({ length: steps }, (_, i): Point3 => {
    const angle = from + ((to - from) * i) / (steps - 1);
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z];
  });
}

/** Quanto o rotor balança para cada lado com a caixa aberta. */
export const ROTOR_SWAY = 0.35;

/** Pontos que delimitam cada camada, com a caixa fechada. */
const POINTS: Record<LayerId, readonly Point3[]> = {
  crystal: [...arc(1.7, 0.35), ...arc(1, 0.52)],
  bezel: [...arc(1.93, 0.3), ...arc(1.8, 0.47)],
  // O cubo, que fica no mesmo lugar a qualquer hora.
  hands: arc(0.1, 0.2),
  dial: [...arc(1.74, 0.07), ...arc(1.74, 0.12)],
  case: [
    ...arc(2.06, -0.16),
    ...arc(2.06, 0.12),
    ...arc(1.93, 0.3),
    ...arc(1.86, -0.47),
    ...arc(0.215, 0, { x: 2.12 }).map(([x, y]): Point3 => [2.335, y, x - 2.12]),
    ...[-1.24, 1.24].flatMap((x) =>
      [-1, 1].flatMap((side): Point3[] => [
        [x, side * 2.1, 0.15],
        [x, side * 2.45, -0.08],
        [x, side * 2.57, -0.36],
        [x, side * 2.5, -0.43],
      ]),
    ),
  ],
  train: (Object.keys(GEARS) as GearId[]).flatMap((id) =>
    arc(outerRadius(id), GEARS[id].z, ARBORS[GEARS[id].arbor].position),
  ),
  balance: arc(BALANCE.outerRadius, BALANCE.z, BALANCE.position),
  plate: [...arc(1.68, -0.3), ...arc(1.68, -0.365)],
  rotor: [-0.39, -0.479].flatMap((z) =>
    arc(1.6, z, { from: Math.PI - ROTOR_SWAY, to: 2 * Math.PI + ROTOR_SWAY }),
  ),
};

export function layerOutlines(pose: Pose, width: number, height: number): Record<LayerId, Outline> {
  const project = projector(pose, width, height);
  const layout = layoutFor(width, height);
  const outline = (id: LayerId): Outline => {
    const offset = layerOffset(id, pose.separation, pose.turn, layout);
    return hull(POINTS[id].map(([x, y, z]) => project(x, y, z + offset)));
  };
  return {
    crystal: outline("crystal"),
    bezel: outline("bezel"),
    hands: outline("hands"),
    dial: outline("dial"),
    case: outline("case"),
    train: outline("train"),
    balance: outline("balance"),
    plate: outline("plate"),
    rotor: outline("rotor"),
  };
}

/** Envoltória convexa, pelo método da cadeia monótona. */
function hull(points: readonly ScreenPoint[]): ScreenPoint[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (ordered: readonly ScreenPoint[]) => {
    const chain: ScreenPoint[] = [];
    for (const point of ordered) {
      while (chain.length > 1 && !turnsLeft(chain, point)) chain.pop();
      chain.push(point);
    }
    return chain.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.toReversed())];
}

function turnsLeft(chain: readonly ScreenPoint[], next: ScreenPoint): boolean {
  const a = chain.at(-2);
  const b = chain.at(-1);
  if (!a || !b) return true;
  return (b.x - a.x) * (next.y - b.y) - (b.y - a.y) * (next.x - b.x) > 1e-6;
}
