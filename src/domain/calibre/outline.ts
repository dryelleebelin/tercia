/**
 * Contornos das rodas e da âncora, prontos para virar volume na cena e traço no desenho.
 *
 * Cada contorno é uma lista de pontos em volta do eixo da peça, no sentido anti-horário e sem
 * repetir o primeiro. As rodas têm o centro de um dente no ângulo zero.
 */
import {
  ARBORS,
  ESCAPEMENT,
  GEARS,
  MESHES,
  distance,
  outerRadius,
  pitchRadius,
  type GearId,
  type Point,
} from "./calibre";

const HALF_PITCH = Math.PI / 2;

/** Medidas do dente em módulos. A roda empurra com a ponta, e o pinhão recebe no flanco. */
const WHEEL_TOOTH = { thickness: HALF_PITCH * 0.94, addendum: 1, dedendum: 0.75 };
const PINION_TOOTH = { thickness: HALF_PITCH * 0.8, addendum: 0.4, dedendum: 1.3 };

const TIP_STEPS = 5;
/** Meia largura mínima da ponta, em módulos, para o dente não acabar em agulha. */
const TIP_LAND = 0.12;

function polar(radius: number, angle: number): Point {
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

export function rotate({ x, y }: Point, angle: number): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

const MATES = new Map<GearId, GearId>(
  MESHES.flatMap(({ driver, driven }): [GearId, GearId][] => [
    [driver, driven],
    [driven, driver],
  ]),
);

/**
 * Quanto o flanco já se inclinou, em radianos, ao chegar a `radius`. É a epicicloide de um círculo
 * de raio `rolling` rolando por fora do círculo primitivo.
 */
function epicycloidLean(pitch: number, rolling: number, radius: number): number {
  const reach = pitch + rolling;
  const cos = (reach ** 2 + rolling ** 2 - radius ** 2) / (2 * rolling * reach);
  const rolled = (Math.acos(Math.min(1, cos)) * rolling) / pitch;
  const x = reach * Math.cos(rolled) - rolling * Math.cos((reach / rolling) * rolled);
  const y = reach * Math.sin(rolled) - rolling * Math.sin((reach / rolling) * rolled);
  return Math.atan2(y, x);
}

/**
 * Perfil cicloidal, o dos relógios. Abaixo do raio primitivo, o flanco é uma reta para o centro.
 * Acima, é a epicicloide gerada por um círculo com metade do raio da vizinha. Esse par de curvas
 * rola uma sobre a outra sem se atravessar. `tipSteps` são os pontos da curva da ponta.
 */
export function gearOutline(id: GearId, tipSteps = TIP_STEPS): Point[] {
  const { teeth, module } = GEARS[id];
  const mate = MATES.get(id) ?? id;
  const shape = teeth > GEARS[mate].teeth ? WHEEL_TOOTH : PINION_TOOTH;
  const pitch = pitchRadius(id);
  const rolling = pitchRadius(mate) / 2;
  const half = (shape.thickness * module) / 2 / pitch;
  const land = (TIP_LAND * module) / pitch;

  let tip = Math.min(pitch + shape.addendum * module, outerRadius(id));
  while (half - epicycloidLean(pitch, rolling, tip) < land) tip -= module / 100;

  const flank = [polar(pitch - shape.dedendum * module, -half), polar(pitch, -half)];
  for (let i = 1; i <= tipSteps; i++) {
    const radius = pitch + ((tip - pitch) * i) / tipSteps;
    flank.push(polar(radius, -half + epicycloidLean(pitch, rolling, radius)));
  }
  const tooth = [...flank, ...flank.map(({ x, y }) => ({ x, y: -y })).reverse()];
  return repeat(tooth, teeth);
}

function repeat(tooth: readonly Point[], times: number): Point[] {
  return Array.from({ length: times }, (_, i) =>
    tooth.map((point) => rotate(point, (i / times) * 2 * Math.PI)),
  ).flat();
}

const ESCAPE_TOOTH_HEIGHT = 0.05;

/** Dentes inclinados para a frente: só a ponta, no ângulo zero, toca a âncora. */
export function escapeWheelOutline(): Point[] {
  const { wheelRadius, wheelTeeth } = ESCAPEMENT;
  const root = wheelRadius - ESCAPE_TOOTH_HEIGHT;
  return repeat(
    [polar(root, -0.16), polar(wheelRadius, -0.015), polar(wheelRadius, 0), polar(root, -0.06)],
    wheelTeeth,
  );
}

/** Medidas de cada rubi da âncora. Os ângulos são vistos do centro do escape. */
const PALLET = { gap: 0.01, width: 0.075, depth: 0.011, slope: 0.004, height: 0.04 };

/** Direção do escape para a âncora, a linha de simetria dos dois braços. */
export const PALLET_AXIS = Math.atan2(
  ESCAPEMENT.palletPivot.y - ARBORS.escape.position.y,
  ESCAPEMENT.palletPivot.x - ARBORS.escape.position.x,
);

/**
 * Os dois rubis, entrada e saída, em volta do eixo da âncora e com ela no meio do curso. Cada um é
 * desenhado na posição em que trava a roda e depois devolvido ao meio.
 */
export function palletOutlines(): readonly [entry: Point[], exit: Point[]] {
  const { lift, palletSpan } = ESCAPEMENT;
  return [pallet(-palletSpan / 2, -lift), pallet(palletSpan / 2, lift)];
}

function pallet(side: number, lockedAt: number): Point[] {
  const { gap, width, depth, slope, height } = PALLET;
  const { wheelRadius, palletPivot } = ESCAPEMENT;
  const start = PALLET_AXIS + side + gap;
  const end = start + width;
  const corners = [
    polar(wheelRadius - depth, start),
    polar(wheelRadius - depth + slope, end),
    polar(wheelRadius + height, end),
    polar(wheelRadius + height, start),
  ];
  const pivot = distance(ARBORS.escape.position, palletPivot);
  const { x, y } = polar(pivot, PALLET_AXIS);
  return corners.map((corner) => rotate({ x: corner.x - x, y: corner.y - y }, -lockedAt));
}
