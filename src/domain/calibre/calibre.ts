/**
 * O calibre: eixos, rodas e o que engrena com o quê.
 *
 * Unidades da cena, com a origem no centro do mostrador e o relógio visto de frente. x cresce para
 * a direita, y para cima e z na direção de quem olha. A caixa tem 38 mm e raio 2,06.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

export type ArborId = "barrel" | "center" | "third" | "seconds" | "escape" | "motion" | "hour";

interface Arbor {
  readonly position: Point;
  /** Gira num rubi da platina, no fundo. */
  readonly pivotsInPlate: boolean;
  /** Atravessa o mostrador e leva um ponteiro. */
  readonly carriesHand: boolean;
}

export const ARBORS = {
  barrel: { position: { x: -0.4006, y: 0.6411 }, pivotsInPlate: true, carriesHand: false },
  center: { position: { x: 0, y: 0 }, pivotsInPlate: true, carriesHand: true },
  third: { position: { x: -0.4671, y: -0.518 }, pivotsInPlate: true, carriesHand: false },
  seconds: { position: { x: 0, y: -0.92 }, pivotsInPlate: true, carriesHand: true },
  // Sem rubi na platina: atrás dele passa o balanço.
  escape: { position: { x: 0.355, y: -0.6003 }, pivotsInPlate: false, carriesHand: false },
  // Leva a redução de 12 para 1 entre o ponteiro dos minutos e o das horas.
  motion: {
    position: { x: 0.288 * Math.cos(Math.PI / 6), y: 0.288 * Math.sin(Math.PI / 6) },
    pivotsInPlate: false,
    carriesHand: false,
  },
  // Um tubo em volta do eixo do centro.
  hour: { position: { x: 0, y: 0 }, pivotsInPlate: false, carriesHand: true },
} as const satisfies Record<ArborId, Arbor>;

export const ARBOR_RADIUS = 0.025;

/** Espessura de cada roda. As alturas abaixo deixam folga entre os níveis. */
export const LEVEL_THICKNESS = 0.032;

/** Alturas, da mais próxima do mostrador à mais próxima da platina. */
const LEVEL = {
  hour: 0.034,
  motion: -0.0145,
  barrel: -0.063,
  center: -0.1115,
  third: -0.16,
  seconds: -0.2085,
  escape: -0.257,
  balance: -0.335,
} as const;

const PLATE_FRONT = -0.3;
const HANDS_FRONT = 0.35;

export type GearId =
  | "barrelWheel"
  | "centerPinion"
  | "centerWheel"
  | "thirdPinion"
  | "thirdWheel"
  | "secondsPinion"
  | "secondsWheel"
  | "escapePinion"
  | "cannonPinion"
  | "motionWheel"
  | "motionPinion"
  | "hourWheel";

export interface Gear {
  readonly arbor: ArborId;
  readonly teeth: number;
  readonly module: number;
  /** Altura do meio da espessura. */
  readonly z: number;
}

export const GEARS = {
  barrelWheel: { arbor: "barrel", teeth: 96, module: 0.014, z: LEVEL.barrel },
  centerPinion: { arbor: "center", teeth: 12, module: 0.014, z: LEVEL.barrel },
  centerWheel: { arbor: "center", teeth: 80, module: 0.0155, z: LEVEL.center },
  thirdPinion: { arbor: "third", teeth: 10, module: 0.0155, z: LEVEL.center },
  thirdWheel: { arbor: "third", teeth: 75, module: 0.0145, z: LEVEL.third },
  secondsPinion: { arbor: "seconds", teeth: 10, module: 0.0145, z: LEVEL.third },
  secondsWheel: { arbor: "seconds", teeth: 84, module: 0.0105, z: LEVEL.seconds },
  escapePinion: { arbor: "escape", teeth: 7, module: 0.0105, z: LEVEL.seconds },
  cannonPinion: { arbor: "center", teeth: 12, module: 0.012, z: LEVEL.motion },
  motionWheel: { arbor: "motion", teeth: 36, module: 0.012, z: LEVEL.motion },
  motionPinion: { arbor: "motion", teeth: 10, module: 0.01152, z: LEVEL.hour },
  hourWheel: { arbor: "hour", teeth: 40, module: 0.01152, z: LEVEL.hour },
} as const satisfies Record<GearId, Gear>;

export interface Mesh {
  readonly driver: GearId;
  readonly driven: GearId;
}

/** Quem move quem: do tambor ao escape e, à parte, dos minutos às horas. */
export const MESHES = [
  { driver: "barrelWheel", driven: "centerPinion" },
  { driver: "centerWheel", driven: "thirdPinion" },
  { driver: "thirdWheel", driven: "secondsPinion" },
  { driver: "secondsWheel", driven: "escapePinion" },
  { driver: "cannonPinion", driven: "motionWheel" },
  { driver: "motionPinion", driven: "hourWheel" },
] as const satisfies readonly Mesh[];

export const BALANCE = {
  position: { x: 0.62, y: -0.86 },
  radius: 0.5,
  /** Até a ponta dos parafusos do aro. */
  outerRadius: 0.53,
  rollerRadius: 0.045,
  oscillationsPerSecond: 4,
  /** Quanto o balanço gira para cada lado, em radianos. */
  amplitude: 1.9,
  z: LEVEL.balance,
} as const;

const ESCAPE_WHEEL_RADIUS = 0.18;
const ESCAPE_WHEEL_TEETH = 20;

/** Os dois braços da âncora abraçam três dentes e meio: quando um solta, o outro segura. */
const PALLET_SPAN = (3.5 / ESCAPE_WHEEL_TEETH) * 2 * Math.PI;

export const ESCAPEMENT = {
  wheelTeeth: ESCAPE_WHEEL_TEETH,
  wheelRadius: ESCAPE_WHEEL_RADIUS,
  palletSpan: PALLET_SPAN,
  /** Quanto a âncora gira para cada lado do meio, em radianos. */
  lift: 0.11,
  /** Onde as tangentes à roda, nos dois pontos de contato, se cruzam. */
  palletPivot: pointToward(
    ARBORS.escape.position,
    BALANCE.position,
    ESCAPE_WHEEL_RADIUS / Math.cos(PALLET_SPAN / 2),
  ),
  z: LEVEL.escape,
} as const;

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pointToward(from: Point, to: Point, length: number): Point {
  const k = length / distance(from, to);
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
}

export function pitchRadius(gear: GearId): number {
  return (GEARS[gear].module * GEARS[gear].teeth) / 2;
}

/** Até a ponta do dente: o raio primitivo mais um módulo. */
export function outerRadius(gear: GearId): number {
  return pitchRadius(gear) + GEARS[gear].module;
}

/** Trecho em z que o eixo ocupa: `[fundo, frente]`. */
export function arborSpan(arbor: ArborId): readonly [back: number, front: number] {
  const levels: number[] = Object.values(GEARS)
    .filter((gear) => gear.arbor === arbor)
    .map((gear) => gear.z);
  if (arbor === "escape") levels.push(ESCAPEMENT.z);
  const { pivotsInPlate, carriesHand } = ARBORS[arbor];
  return [
    pivotsInPlate ? PLATE_FRONT : Math.min(...levels) - LEVEL_THICKNESS / 2,
    carriesHand ? HANDS_FRONT : Math.max(...levels) + LEVEL_THICKNESS / 2,
  ];
}

const RATES = solveRates();

/**
 * O eixo do centro leva o ponteiro dos minutos, e por isso dá uma volta por hora. Todas as outras
 * velocidades saem da contagem de dentes. Zero marca o eixo ainda não resolvido.
 */
function solveRates(): Readonly<Record<ArborId, number>> {
  const rates = { barrel: 0, center: 1, third: 0, seconds: 0, escape: 0, motion: 0, hour: 0 };
  for (const mesh of MESHES) {
    const driver = GEARS[mesh.driver];
    const driven = GEARS[mesh.driven];
    if (rates[driver.arbor] === 0) {
      rates[driver.arbor] = (-rates[driven.arbor] * driven.teeth) / driver.teeth;
    } else {
      rates[driven.arbor] = (-rates[driver.arbor] * driver.teeth) / driven.teeth;
    }
  }
  return rates;
}

/** Voltas por hora. Positivo é horário, visto de frente. */
export function turnsPerHour(arbor: ArborId): number {
  return RATES[arbor];
}
