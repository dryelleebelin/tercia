/**
 * Os ângulos do mecanismo a partir da hora, em segundos desde a meia-noite.
 *
 * Radianos no sentido matemático: positivo é anti-horário, visto de frente. À meia-noite todos os
 * eixos estão em zero, e um dia tem um número inteiro de voltas em todos eles.
 */
import {
  ARBORS,
  BALANCE,
  ESCAPEMENT,
  GEARS,
  MESHES,
  turnsPerHour,
  type ArborId,
  type GearId,
} from "./calibre";

const TURN = 2 * Math.PI;
const BEATS_PER_SECOND = BALANCE.oscillationsPerSecond * 2;

/** Parte final de cada batida em que o escape corre de um braço da âncora para o outro. */
const DROP = 0.25;

/** O instante da batida e quanto dela já correu, de 0 (travado) a 1 (na batida seguinte). */
function beatAt(seconds: number): { beat: number; progress: number } {
  const beats = seconds * BEATS_PER_SECOND;
  const beat = Math.floor(beats);
  const k = Math.max(0, (beats - beat - (1 - DROP)) / DROP);
  return { beat, progress: k * k * (3 - 2 * k) };
}

export function arborAngle(arbor: ArborId, seconds: number): number {
  const { beat, progress } = beatAt(seconds);
  const hours = (beat + progress) / BEATS_PER_SECOND / 3600;
  return -turnsPerHour(arbor) * hours * TURN;
}

/** Direção do eixo da primeira roda para o da segunda. */
function direction(from: ArborId, to: ArborId): number {
  const a = ARBORS[from].position;
  const b = ARBORS[to].position;
  return Math.atan2(b.y - a.y, b.x - a.x);
}

const MOUNTS = solveMounts();

/**
 * Com que giro cada roda é presa ao eixo, para o dente de uma encontrar o vão da outra. A conta é
 * feita uma vez, no tempo zero. Depois disso, a relação de dentes mantém o encaixe.
 */
function solveMounts(): Readonly<Record<GearId, number>> {
  // As rodas motoras ficam em zero: o dente de referência aponta para a direita.
  const mounts = Object.fromEntries(Object.keys(GEARS).map((id) => [id, 0])) as Record<
    GearId,
    number
  >;
  for (const { driver, driven } of MESHES) {
    const phi = direction(GEARS[driver].arbor, GEARS[driven].arbor);
    const teeth = GEARS[driven].teeth;
    const ratio = GEARS[driver].teeth / teeth;
    mounts[driven] = phi + Math.PI - Math.PI / teeth + (phi - mounts[driver]) * ratio;
  }
  return mounts;
}

/** Ângulo do centro de um dente. */
export function gearAngle(gear: GearId, seconds: number): number {
  return MOUNTS[gear] + arborAngle(GEARS[gear].arbor, seconds);
}

/** Direção do escape para a âncora, a linha de simetria dos dois braços. */
const PALLET_AXIS = Math.atan2(
  ESCAPEMENT.palletPivot.y - ARBORS.escape.position.y,
  ESCAPEMENT.palletPivot.x - ARBORS.escape.position.x,
);

/** Ângulo da ponta de um dente do escape. No tempo zero, um dente descansa no braço de entrada. */
export function escapeWheelAngle(seconds: number): number {
  return PALLET_AXIS - ESCAPEMENT.palletSpan / 2 + arborAngle("escape", seconds);
}

/** De que lado está a âncora: 1 segura pelo braço de entrada, -1 pelo de saída. */
export function leverSide(seconds: number): number {
  const { beat, progress } = beatAt(seconds);
  const side = beat % 2 === 0 ? 1 : -1;
  return side * (1 - 2 * progress);
}

export function balanceAngle(seconds: number): number {
  return BALANCE.amplitude * Math.sin(seconds * BALANCE.oscillationsPerSecond * TURN);
}

export interface HandAngles {
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
}

/** Graus no sentido horário a partir do 12, de 0 a 360. */
export function handAngles(seconds: number): HandAngles {
  return {
    hours: clockwiseDegrees("hour", seconds),
    minutes: clockwiseDegrees("center", seconds),
    seconds: clockwiseDegrees("seconds", seconds),
  };
}

function clockwiseDegrees(arbor: ArborId, seconds: number): number {
  const degrees = (-arborAngle(arbor, seconds) * 180) / Math.PI;
  return ((degrees % 360) + 360) % 360;
}
