/** Peças do mecanismo. Dentes, posições e alturas vêm do calibre. */
import { BoxGeometry, Curve, Path, Shape, TubeGeometry, Vector3, type BufferGeometry } from "three";
import { escapeWheelAngle, gearAngle } from "@/domain/calibre/angles";
import {
  ARBORS,
  ARBOR_RADIUS,
  BALANCE,
  ESCAPEMENT,
  GEARS,
  LEVEL_THICKNESS,
  arborSpan,
  pitchRadius,
  type ArborId,
  type GearId,
  type Point,
} from "@/domain/calibre/calibre";
import {
  PALLET_AXIS,
  escapeWheelOutline,
  gearOutline,
  palletOutlines,
} from "@/domain/calibre/outline";
import { circleHole, merge, pin, plate, shapeOf, type Pair } from "./shapes";

const pairs = (points: readonly Point[]) => points.map(({ x, y }): Pair => [x, y]);

const COLLAR = 0.045;
/** Chanfro dos dentes: apanha luz sem mudar o contorno do meio da espessura. */
const TOOTH_BEVEL = 0.003;

/** Onde os eixos que levam ponteiro terminam, dentro do furo de cada um. */
const HAND_END: Partial<Record<ArborId, number>> = { center: 0.24, hour: 0.185, seconds: 0.13 };

export interface ArborParts {
  readonly arbor: ArborId;
  readonly brass: BufferGeometry | undefined;
  readonly steel: BufferGeometry;
}

const BRASS_WHEELS = new Map<GearId, number>([
  ["centerWheel", 5],
  ["thirdWheel", 4],
  ["secondsWheel", 5],
  ["motionWheel", 4],
  ["hourWheel", 4],
]);

/** Cada eixo com tudo o que gira preso nele, já no ângulo de montagem. */
/** Um eixo por vez: gerar os dentes de todos de uma só vez travaria a página. */
export function* trainParts(): Generator<ArborParts> {
  for (const arbor of Object.keys(ARBORS) as ArborId[]) {
    const brass: BufferGeometry[] = [];
    const steel: BufferGeometry[] = [shaft(arbor)];
    for (const id of (Object.keys(GEARS) as GearId[]).filter((g) => GEARS[g].arbor === arbor)) {
      const spokes = BRASS_WHEELS.get(id);
      if (id === "barrelWheel") {
        brass.push(barrelDrum());
        steel.push(mainspring());
      } else if (spokes) {
        brass.push(wheel(id, spokes));
        steel.push(pin(COLLAR, LEVEL_THICKNESS + 0.008, 0, 0, GEARS[id].z, 28));
      } else {
        steel.push(gear(shapeOf(pairs(gearOutline(id))), id));
      }
    }
    yield { arbor, brass: brass.length > 0 ? merge(brass) : undefined, steel: merge(steel) };
  }
}

function shaft(arbor: ArborId): BufferGeometry {
  const [back, front] = arborSpan(arbor);
  const end = HAND_END[arbor] ?? front;
  // O das horas é um tubo em volta do eixo do centro.
  const radius = arbor === "hour" ? ARBOR_RADIUS + 0.012 : ARBOR_RADIUS;
  return pin(radius, end - back, 0, 0, (end + back) / 2, 24);
}

function gear(shape: Shape, id: GearId): BufferGeometry {
  return plate(shape, LEVEL_THICKNESS, GEARS[id].z, TOOTH_BEVEL).rotateZ(gearAngle(id, 0));
}

function wheel(id: GearId, spokes: number): BufferGeometry {
  const shape = shapeOf(pairs(gearOutline(id)));
  const pitch = pitchRadius(id);
  const rim = pitch - GEARS[id].module - Math.max(0.02, pitch * 0.09);
  shape.holes.push(...windows(Math.max(COLLAR * 1.5, pitch * 0.2), rim, spokes, pitch * 0.09));
  return gear(shape, id);
}

/** Vãos entre os raios de uma roda. Os raios têm a mesma largura do centro ao aro. */
function windows(inner: number, outer: number, count: number, width: number): Path[] {
  const step = (Math.PI * 2) / count;
  const a = Math.asin(width / 2 / inner);
  const b = Math.asin(width / 2 / outer);
  return Array.from({ length: count }, (_, i) => {
    const from = i * step;
    const path = new Path();
    path.absarc(0, 0, outer, from + b, from + step - b, false);
    path.absarc(0, 0, inner, from + step - a, from + a, true);
    path.closePath();
    return path;
  });
}

const DRUM_INNER = 0.565;

/** O tambor é aberto para a frente: a mola que move o relógio fica à vista. */
function barrelDrum(): BufferGeometry {
  const { z } = GEARS.barrelWheel;
  const shape = shapeOf(pairs(gearOutline("barrelWheel")));
  shape.holes.push(circleHole(0, 0, DRUM_INNER));
  const floor = pin(DRUM_INNER + 0.01, 0.006, 0, 0, z - LEVEL_THICKNESS / 2 + 0.005, 72);
  return merge([gear(shape, "barrelWheel"), floor]);
}

function mainspring(): BufferGeometry {
  const { z } = GEARS.barrelWheel;
  return merge([
    coil(0.09, DRUM_INNER - 0.012, 13, 0.0075, 620).translate(0, 0, z + 0.004),
    pin(0.085, LEVEL_THICKNESS, 0, 0, z, 32),
  ]);
}

class Spiral extends Curve<Vector3> {
  constructor(
    private readonly from: number,
    private readonly to: number,
    private readonly turns: number,
  ) {
    super();
  }

  override getPoint(t: number, target = new Vector3()): Vector3 {
    const angle = t * this.turns * Math.PI * 2;
    const radius = this.from + (this.to - this.from) * t;
    return target.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
  }
}

function coil(from: number, to: number, turns: number, thickness: number, steps: number) {
  return new TubeGeometry(new Spiral(from, to, turns), steps, thickness, 5);
}

/** Raio de dentro e de fora do aro liso da roda de escape. */
const ESCAPE_RIM = { inner: 0.105, outer: 0.13 } as const;
const ESCAPE_DEPTH = 0.022;

export function escapeWheel(): BufferGeometry {
  const shape = shapeOf(pairs(escapeWheelOutline()));
  shape.holes.push(...windows(0.05, ESCAPE_RIM.inner, 4, 0.02));
  return plate(shape, ESCAPE_DEPTH, ESCAPEMENT.z, TOOTH_BEVEL).rotateZ(escapeWheelAngle(0));
}

function ring(inner: number, outer: number, depth: number, z: number): BufferGeometry {
  const shape = new Shape().absarc(0, 0, outer, 0, Math.PI * 2, false);
  shape.holes.push(circleHole(0, 0, inner));
  return plate(shape, depth, z, 0.002, 72);
}

/**
 * O que o olho vê quando a roda de escape e o balanço andam depressa demais: o aro continua nítido,
 * e dentes, raios e parafusos viram um véu.
 */
export function blurredParts() {
  const { radius, outerRadius, z } = BALANCE;
  return {
    escape: {
      rim: ring(ESCAPE_RIM.inner, ESCAPE_RIM.outer, ESCAPE_DEPTH, ESCAPEMENT.z),
      veil: ring(0.03, ESCAPEMENT.wheelRadius, 0.006, ESCAPEMENT.z),
    },
    balance: {
      rim: ring(radius - 0.065, radius, 0.036, z),
      veil: ring(0.03, outerRadius, 0.006, z),
    },
  };
}

/** Distância do centro do balanço ao pino que empurra a âncora. */
const IMPULSE_RADIUS = 0.035;

/** A âncora em volta do próprio eixo, no meio do curso. */
export function lever() {
  const z = ESCAPEMENT.z;
  const stones = palletOutlines();
  const arms = stones.map((stone) => {
    const outer = stone.slice(2);
    const x = outer.reduce((sum, point) => sum + point.x, 0) / 2;
    const y = outer.reduce((sum, point) => sum + point.y, 0) / 2;
    return bar(Math.hypot(x, y) + 0.006, 0.013, z).rotateZ(Math.atan2(y, x));
  });
  const reach = Math.hypot(
    BALANCE.position.x - ESCAPEMENT.palletPivot.x,
    BALANCE.position.y - ESCAPEMENT.palletPivot.y,
  );
  const pinAt = reach - IMPULSE_RADIUS;
  const fork = [
    bar(pinAt - 0.012, 0.009, z),
    ...[-1, 1].map((side) =>
      plate(
        shapeOf([
          [pinAt - 0.03, side * 0.002],
          [pinAt + 0.006, side * 0.0085],
          [pinAt + 0.008, side * 0.017],
          [pinAt - 0.03, side * 0.014],
        ]),
        0.02,
        z,
        0,
      ),
    ),
  ].map((part) => part.rotateZ(PALLET_AXIS));
  return {
    steel: merge([...arms, ...fork, pin(0.026, 0.026, 0, 0, z, 24), pin(0.012, 0.05, 0, 0, z, 16)]),
    ruby: merge(stones.map((stone) => plate(shapeOf(pairs(stone)), 0.024, z, 0))),
  };
}

/** Barra da origem até `length`, no eixo x. */
function bar(length: number, half: number, z: number): BufferGeometry {
  const corners: Pair[] = [
    [0, -half],
    [length, -half],
    [length, half],
    [0, half],
  ];
  return plate(shapeOf(corners), 0.02, z, 0.002);
}

/** O balanço em volta do próprio eixo, em repouso: o pino aponta para a âncora. */
export function balance() {
  const { radius, outerRadius, rollerRadius, z } = BALANCE;
  const rim = new Shape().absarc(0, 0, radius, 0, Math.PI * 2, false);
  rim.holes.push(...windows(0.07, radius - 0.065, 2, 0.05));
  const screws = Array.from({ length: 12 }, (_, i) =>
    pin(0.024, outerRadius - radius + 0.03, 0, 0, 0, 14)
      .rotateY(Math.PI / 2)
      .translate((radius + outerRadius) / 2 - 0.015, 0, z)
      .rotateZ(((i + 0.5) / 12) * Math.PI * 2),
  );
  const toLever = PALLET_AXIS + Math.PI;
  return {
    brass: plate(rim, 0.036, z, 0.006, 72),
    steel: merge([
      ...screws,
      pin(rollerRadius, 0.014, 0, 0, -0.288, 32),
      pin(0.014, 0.12, 0, 0, -0.302, 16),
    ]),
    ruby: pin(
      0.006,
      0.05,
      Math.cos(toLever) * IMPULSE_RADIUS,
      Math.sin(toLever) * IMPULSE_RADIUS,
      -0.268,
      16,
    ),
    // Presa na ponta de fora, ela não gira com o balanço: abre e fecha.
    hairspring: coil(0.05, 0.31, 8, 0.0055, 420).translate(0, 0, -0.308),
  };
}

const PLATE = { radius: 1.68, front: -0.3, back: -0.365 } as const;
const PLATE_DEPTH = PLATE.front - PLATE.back;
const PLATE_MIDDLE = (PLATE.front + PLATE.back) / 2;
const SCREWS: readonly Pair[] = [
  [-1.3, 0.7],
  [1.3, 0.7],
  [0, 1.45],
  [-0.9, -1.15],
  [1.45, -0.4],
  [-1.5, -0.2],
];

/** Direção, a partir do balanço, em que a ponte dele se prende à platina. */
const BRIDGE_ANGLE = -2.42;
const BRIDGE = { inner: 0.075, outer: 0.13, length: 0.68, z: -0.3725, depth: 0.017 } as const;

export function plateParts() {
  const disc = new Shape().absarc(0, 0, PLATE.radius, 0, Math.PI * 2, false);
  const { x, y } = BALANCE.position;
  disc.holes.push(circleHole(x, y, 0.56));
  const foot: Pair = [
    x + Math.cos(BRIDGE_ANGLE) * BRIDGE.length,
    y + Math.sin(BRIDGE_ANGLE) * BRIDGE.length,
  ];
  const both = (at: readonly Pair[], radius: number, height: number) =>
    at.map(([sx, sy]) => pin(radius, height, sx, sy, PLATE_MIDDLE, 28));
  const pivots = Object.values(ARBORS)
    .filter((arbor) => arbor.pivotsInPlate)
    .map(({ position }): Pair => [position.x, position.y]);
  const back = PLATE.back - 0.0165;
  return {
    striped: plate(disc, PLATE_DEPTH, PLATE_MIDDLE, 0.008, 128),
    steel: bridge().rotateZ(BRIDGE_ANGLE).translate(x, y, 0),
    blue: merge([
      ...both(SCREWS, 0.085, PLATE_DEPTH + 0.03),
      pin(0.05, 0.02, ...foot, back + 0.006, 28),
    ]),
    slots: merge(
      SCREWS.flatMap(([sx, sy], i) =>
        [PLATE.front + 0.0135, PLATE.back - 0.0135].map((z) =>
          new BoxGeometry(0.15, 0.022, 0.005).rotateZ(i * 1.1).translate(sx, sy, z),
        ),
      ),
    ),
    ruby: merge([
      ...both(pivots, 0.062, PLATE_DEPTH + 0.012),
      pin(0.045, 0.021, x, y, BRIDGE.z, 28),
    ]),
  };
}

/** Ponte do balanço: atravessa o furo da platina e segura o eixo por trás. */
function bridge(): BufferGeometry {
  const { inner, outer, length, z, depth } = BRIDGE;
  const shape = new Shape();
  shape.absarc(0, 0, inner, Math.PI / 2, (Math.PI * 3) / 2, false);
  shape.lineTo(length, -outer);
  shape.absarc(length, 0, outer, -Math.PI / 2, Math.PI / 2, false);
  shape.closePath();
  return plate(shape, depth, z, 0.004);
}

const ROTOR = { front: -0.39, back: -0.479 } as const;

/** Meia-lua pendurada no centro: o peso fica na borda de latão. */
export function rotorParts() {
  const middle = (ROTOR.front + ROTOR.back) / 2;
  const depth = ROTOR.front - ROTOR.back;
  const weight = new Shape();
  weight.absarc(0, 0, 1.6, Math.PI, Math.PI * 2, false);
  weight.absarc(0, 0, 1.24, Math.PI * 2, Math.PI, true);
  weight.closePath();
  const web = new Shape();
  web.absarc(0, 0, 1.26, Math.PI * 1.08, Math.PI * 1.92, false);
  web.lineTo(0.2, 0.06);
  web.absarc(0, 0, 0.22, 0.28, Math.PI - 0.28, false);
  web.closePath();
  return {
    brass: plate(weight, depth, middle, 0.012, 96),
    striped: plate(web, depth * 0.45, middle, 0.006, 96),
    steel: pin(0.2, depth, 0, 0, middle, 48),
  };
}
