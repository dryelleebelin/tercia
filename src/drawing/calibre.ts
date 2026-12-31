/**
 * O desenho técnico do mecanismo, visto de cima, a partir dos mesmos dados da cena.
 *
 * Cem unidades do SVG valem uma da cena. O y do SVG cresce para baixo, e por isso posições e giros
 * trocam de sinal aqui, e só aqui.
 */
import { balanceAngle, escapeWheelAngle, gearAngle, leverAngle } from "@/domain/calibre/angles";
import {
  ARBORS,
  BALANCE,
  ESCAPEMENT,
  GEARS,
  MESHES,
  pitchRadius,
  turnsPerHour,
  type ArborId,
  type GearId,
  type Point,
} from "@/domain/calibre/calibre";
import { escapeWheelOutline, gearOutline, palletOutlines } from "@/domain/calibre/outline";

const SCALE = 100;
/** Pontos na curva da ponta do dente. Dois bastam no tamanho do desenho. */
const TIP_STEPS = 2;

export interface DrawnGear extends Point {
  readonly id: GearId;
  readonly arbor: ArborId;
  /** Contorno em volta do eixo, com o centro de um dente no ângulo zero. */
  readonly path: string;
  /** Raio do círculo primitivo, onde as rodas de um par se tocam. */
  readonly pitch: number;
  readonly wheel: boolean;
}

/** Da platina para o mostrador, para a roda da frente cobrir a de trás. */
export const gears: readonly DrawnGear[] = (Object.keys(GEARS) as GearId[])
  .sort((a, b) => GEARS[a].z - GEARS[b].z)
  .map((id) => {
    const { arbor, teeth } = GEARS[id];
    return {
      id,
      arbor,
      ...place(ARBORS[arbor].position),
      path: toPath(gearOutline(id, TIP_STEPS)),
      pitch: round(pitchRadius(id) * SCALE),
      wheel: teeth > 12,
    };
  });

export const escapement = {
  wheel: {
    ...place(ARBORS.escape.position),
    path: toPath(escapeWheelOutline()),
    radius: ESCAPEMENT.wheelRadius * SCALE,
  },
  lever: {
    ...place(ESCAPEMENT.palletPivot),
    paths: palletOutlines().map(toPath),
  },
  balance: {
    ...place(BALANCE.position),
    radius: BALANCE.radius * SCALE,
    roller: BALANCE.rollerRadius * SCALE,
  },
};

/** Giros em graus, no sentido do SVG. */
export const gearTurn = (id: GearId, seconds: number) => toDegrees(gearAngle(id, seconds));
export const escapeTurn = (seconds: number) => toDegrees(escapeWheelAngle(seconds));
export const leverTurn = (seconds: number) => toDegrees(leverAngle(seconds));
export const balanceTurn = (seconds: number) => toDegrees(balanceAngle(seconds));

function toDegrees(angle: number): number {
  return (-angle * 180) / Math.PI;
}

function round(value: number): number {
  // Somar zero tira o sinal de "-0".
  return Math.round(value * 10) / 10 + 0;
}

function place({ x, y }: Point): Point {
  return { x: round(x * SCALE), y: round(-y * SCALE) };
}

/** Passos relativos, bem mais curtos que coordenadas absolutas. O erro de arredondar não acumula. */
function toPath(points: readonly Point[]): string {
  const placed = points.map(place);
  return `${placed
    .map(({ x, y }, i) => {
      const before = placed[i - 1];
      return before ? `l${round(x - before.x)} ${round(y - before.y)}` : `M${x} ${y}`;
    })
    .join("")}z`;
}

const NAMES: Readonly<Record<ArborId, { name: string; article: "o" | "a" }>> = {
  barrel: { name: "Tambor", article: "o" },
  center: { name: "Roda do centro", article: "a" },
  third: { name: "Terceira roda", article: "a" },
  seconds: { name: "Roda dos segundos", article: "a" },
  escape: { name: "Roda de escape", article: "a" },
  motion: { name: "Roda de minutaria", article: "a" },
  hour: { name: "Roda das horas", article: "a" },
};

export interface Wheel {
  readonly arbor: ArborId;
  readonly name: string;
  readonly teeth: number;
  readonly pinion: number | undefined;
  /** Voltas por hora, no formato brasileiro. */
  readonly turns: string;
  readonly clockwise: boolean;
}

const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

/** As rodas na ordem em que a força passa: do tambor ao escape e, à parte, até as horas. */
export const WHEELS: readonly Wheel[] = (Object.keys(NAMES) as ArborId[]).map((arbor) => {
  const own = (Object.keys(GEARS) as GearId[]).filter((id) => GEARS[id].arbor === arbor);
  const count = (isPinion: boolean) =>
    own.find((id) => id.endsWith("Pinion") === isPinion && id !== "cannonPinion");
  const wheel = count(false);
  const pinion = count(true);
  const turns = turnsPerHour(arbor);
  return {
    arbor,
    name: NAMES[arbor].name,
    // A roda de escape não engrena em outra: os dentes dela são os que a âncora solta.
    teeth: wheel ? GEARS[wheel].teeth : ESCAPEMENT.wheelTeeth,
    pinion: pinion && GEARS[pinion].teeth,
    turns: decimal.format(Math.abs(turns)),
    clockwise: turns > 0,
  };
});

/** Eixos que engrenam com este. */
export function neighbors(arbor: ArborId): ArborId[] {
  const found = MESHES.flatMap(({ driver, driven }) => {
    const pair: readonly ArborId[] = [GEARS[driver].arbor, GEARS[driven].arbor];
    return pair.includes(arbor) ? pair.filter((id) => id !== arbor) : [];
  });
  return found;
}

const list = new Intl.ListFormat("pt-BR", { type: "conjunction" });

export function caption(arbor: ArborId): string {
  const wheel = WHEELS.find((one) => one.arbor === arbor);
  if (!wheel) throw new Error(`Roda sem nome: ${arbor}.`);
  const { name, teeth, pinion, turns, clockwise } = wheel;
  const teethText = `${teeth} dentes${pinion ? ` e pinhão de ${pinion}` : ""}`;
  const unit = Math.abs(turnsPerHour(arbor)) < 2 ? "volta" : "voltas";
  const near = neighbors(arbor).map(
    (id) => `${NAMES[id].article} ${NAMES[id].name.toLocaleLowerCase("pt-BR")}`,
  );
  return (
    `${name}: ${teethText}. Dá ${turns} ${unit} por hora, ` +
    `no sentido ${clockwise ? "horário" : "anti-horário"}. Engrena com ${list.format(near)}.`
  );
}
