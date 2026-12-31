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
import { PALLET_AXIS } from "./outline";

const TURN = 2 * Math.PI;
const BEATS_PER_SECOND = BALANCE.oscillationsPerSecond * 2;

/** Parte final de cada batida em que o escape corre de um braço da âncora para o outro. */
const DROP = 0.25;

/**
 * O balanço cruza o centro neste ponto da batida e empurra a âncora. Ela termina de virar quando a
 * roda de escape começa a correr, e por isso o dente nunca atravessa o rubi que o segurava.
 */
const UNLOCK = 0.7;
const UNLOCK_LENGTH = 0.16;

/** Quantas batidas inteiras já houve e que parte da atual já correu. */
function beatAt(seconds: number): { beat: number; phase: number } {
  const beats = seconds * BEATS_PER_SECOND;
  const beat = Math.floor(beats);
  return { beat, phase: beats - beat };
}

/** De 0 a 1 entre dois pontos da batida, sem tranco nas pontas. */
function ease(phase: number, from: number, to: number): number {
  const k = Math.min(1, Math.max(0, (phase - from) / (to - from)));
  return k * k * (3 - 2 * k);
}

export function arborAngle(arbor: ArborId, seconds: number): number {
  const { beat, phase } = beatAt(seconds);
  const hours = (beat + ease(phase, 1 - DROP, 1)) / BEATS_PER_SECOND / 3600;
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

/** Ângulo da ponta de um dente do escape. No tempo zero, um dente descansa no braço de entrada. */
export function escapeWheelAngle(seconds: number): number {
  return PALLET_AXIS - ESCAPEMENT.palletSpan / 2 + arborAngle("escape", seconds);
}

/** Giro da âncora a partir do meio do curso. Negativo segura pela entrada, positivo pela saída. */
export function leverAngle(seconds: number): number {
  const { beat, phase } = beatAt(seconds);
  const turned = ease(phase, UNLOCK - UNLOCK_LENGTH / 2, UNLOCK + UNLOCK_LENGTH / 2);
  const side = beat % 2 === 0 ? -1 : 1;
  return side * ESCAPEMENT.lift * (1 - 2 * turned);
}

/** Giro do balanço a partir do repouso, quando o pino dele aponta para a âncora. */
export function balanceAngle(seconds: number): number {
  const sinceUnlock = seconds - UNLOCK / BEATS_PER_SECOND;
  return -BALANCE.amplitude * Math.sin(sinceUnlock * BALANCE.oscillationsPerSecond * TURN);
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
