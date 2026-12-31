/** Onde o relógio está e para onde olha em cada ponto da rolagem. */

export type Layout = "wide" | "tall";

export interface Pose {
  /** Posição na tela: de -1 (esquerda ou base) a 1 (direita ou topo). */
  readonly x: number;
  readonly y: number;
  /** Giros em radianos: de lado, para a frente e no plano da tela. */
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  /** O mínimo que a câmera precisa mostrar a partir do centro, em unidades da cena. */
  readonly halfWidth: number;
  readonly halfHeight: number;
  /** De 0, com a caixa fechada, a 1, com as camadas separadas. */
  readonly separation: number;
  /** De 0, visto de frente, a 1, de costas. Decide para que lado a caixa corre. */
  readonly turn: number;
}

interface Keyframe {
  readonly at: number;
  readonly pose: Pose;
}

/** Abertura vertical da câmera, em graus. */
export const FOV = 24;

/** O que a caixa ocupa a partir do centro. À direita entra a coroa. */
export const CASE_HALF_WIDTH = { left: 2.15, right: 2.45 } as const;

const TILT = { yaw: -0.32, pitch: 0.2, roll: -0.2, separation: 0, turn: 0 } as const;
const SIDE = { yaw: -0.98, pitch: 0.34, roll: 0, separation: 1, turn: 0 } as const;
const BACK = { yaw: -2.12, pitch: 0.12, roll: 0, separation: 1, turn: 1 } as const;
/** De frente outra vez, depois de completar a volta. */
const FACING = {
  yaw: -0.28 - 2 * Math.PI,
  pitch: 0.12,
  roll: -0.12,
  separation: 0,
  turn: 0,
} as const;

/** Cada momento tem um trecho parado, para dar tempo de ler. */
const KEYFRAMES: Record<Layout, readonly [Keyframe, ...Keyframe[]]> = {
  wide: hold([
    [0, 0.04, { ...TILT, x: 0.41, y: 0.04, halfWidth: 4.25, halfHeight: 3 }],
    [0.13, 0.22, { ...TILT, x: 0.66, y: 0.05, halfWidth: 3.2, halfHeight: 2.25 }],
    [0.42, 0.55, { ...SIDE, x: 0, y: 0.15, halfWidth: 4.72, halfHeight: 3.32 }],
    [0.66, 0.76, { ...BACK, x: -0.19, y: 0.15, halfWidth: 4.72, halfHeight: 3.32 }],
    [0.92, 1, { ...FACING, x: 0.12, y: 0.125, halfWidth: 3.7, halfHeight: 2.85 }],
  ]),
  tall: hold([
    [0, 0.04, { ...TILT, x: -0.03, y: 0.2, halfWidth: 2.55, halfHeight: 4.4 }],
    [0.13, 0.22, { ...TILT, x: -0.02, y: 0.22, halfWidth: 2.2, halfHeight: 3.9 }],
    [0.42, 0.55, { ...SIDE, x: 0.05, y: 0.2, halfWidth: 3.1, halfHeight: 6.3 }],
    [0.66, 0.76, { ...BACK, x: 0.05, y: 0.2, halfWidth: 3.1, halfHeight: 6.3 }],
    [0.92, 1, { ...FACING, x: -0.03, y: 0.22, halfWidth: 2.55, halfHeight: 4.6 }],
  ]),
};

function hold(moments: readonly [Moment, ...Moment[]]): readonly [Keyframe, ...Keyframe[]] {
  const [first, ...rest] = moments;
  return [
    { at: first[0], pose: first[2] },
    { at: first[1], pose: first[2] },
    ...rest.flatMap(([from, to, pose]) => [
      { at: from, pose },
      { at: to, pose },
    ]),
  ];
}

type Moment = readonly [from: number, to: number, pose: Pose];

export function layoutFor(width: number, height: number): Layout {
  return width < 820 || width < height ? "tall" : "wide";
}

/** Distância da câmera para caber a largura e a altura que a pose pede. */
export function cameraDistance(pose: Pose, aspect: number): number {
  const halfHeight = Math.max(pose.halfHeight, pose.halfWidth / aspect);
  return halfHeight / Math.tan((FOV * Math.PI) / 360);
}

export function poseAt(progress: number, layout: Layout): Pose {
  const p = Math.min(1, Math.max(0, progress));
  const frames = KEYFRAMES[layout];
  let from = frames[0];
  for (const to of frames) {
    if (p <= to.at) return blend(from, to, p);
    from = to;
  }
  return from.pose;
}

function blend(from: Keyframe, to: Keyframe, p: number): Pose {
  if (from.pose === to.pose) return to.pose;
  const t = (p - from.at) / (to.at - from.at);
  const k = t * t * (3 - 2 * t);
  const mix = (key: keyof Pose) => from.pose[key] + (to.pose[key] - from.pose[key]) * k;
  return {
    x: mix("x"),
    y: mix("y"),
    yaw: mix("yaw"),
    pitch: mix("pitch"),
    roll: mix("roll"),
    halfWidth: mix("halfWidth"),
    halfHeight: mix("halfHeight"),
    separation: mix("separation"),
    turn: mix("turn"),
  };
}
