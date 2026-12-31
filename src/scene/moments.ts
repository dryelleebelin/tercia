/** Os cinco momentos da história e o trecho da rolagem em que cada texto aparece. */

export type MomentId = "abertura" | "mostrador" | "camadas" | "balanco" | "cores";

interface Moment {
  readonly id: MomentId;
  readonly label: string;
  /** Ponto da rolagem para onde a lista de momentos leva. */
  readonly at: number;
  /** O texto entra entre os dois primeiros pontos e sai entre os dois últimos. */
  readonly window: readonly [enter: number, shown: number, leave: number, gone: number];
}

export const MOMENTS = [
  { id: "abertura", label: "Abertura", at: 0, window: [-1, -0.5, 0.03, 0.08] },
  { id: "mostrador", label: "Mostrador", at: 0.18, window: [0.1, 0.14, 0.21, 0.26] },
  { id: "camadas", label: "Camadas", at: 0.5, window: [0.37, 0.42, 0.55, 0.59] },
  { id: "balanco", label: "Balanço", at: 0.71, window: [0.61, 0.66, 0.76, 0.8] },
  { id: "cores", label: "Cores", at: 0.98, window: [0.88, 0.93, 1.5, 2] },
] as const satisfies readonly [Moment, ...Moment[]];

const BY_ID = Object.fromEntries(MOMENTS.map((moment) => [moment.id, moment])) as Record<
  MomentId,
  Moment
>;

function ease(value: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Quanto do texto de um momento aparece, de 0 a 1. */
export function presence(id: MomentId, progress: number): number {
  const [enter, shown, leave, gone] = BY_ID[id].window;
  return Math.min(ease(progress, enter, shown), 1 - ease(progress, leave, gone));
}

/** O momento atual: troca no meio do intervalo entre a saída de um texto e a entrada do outro. */
export function momentAt(progress: number): MomentId {
  let current: Moment = MOMENTS[0];
  for (const next of MOMENTS) {
    if (progress >= (current.window[3] + next.window[0]) / 2) current = next;
  }
  return current.id;
}

/** Sem movimento, a rolagem troca entre cinco poses fixas. */
export function snap(progress: number): number {
  return BY_ID[momentAt(progress)].at;
}
