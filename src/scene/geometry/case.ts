import type { BufferGeometry } from "three";
import { BoxGeometry } from "three";
import {
  loft,
  merge,
  pin,
  plate,
  shapeOf,
  smoothShape,
  softened,
  turned,
  type Pair,
} from "./shapes";

/** Raio externo da caixa. Vale 19 mm: é ele que dá a escala da cena. */
export const CASE_RADIUS = 2.06;
export const DIAL_RADIUS = 1.72;

export function caseMiddle(): BufferGeometry {
  const body = turned(
    [
      [1.73, -0.4],
      [1.9, -0.4],
      [2.02, -0.28],
      [CASE_RADIUS, -0.16],
      [CASE_RADIUS, 0.12],
      [1.99, 0.24],
      [1.93, 0.3],
      [1.73, 0.3],
    ],
    0.06,
  );
  return merge([body, ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => lug(sx, sy)))]);
}

/** Alça da pulseira, desenhada de perfil: sai da lateral e desce em direção ao pulso. */
function lug(sideX: number, sideY: number): BufferGeometry {
  const profile = smoothShape([
    [1.5, 0.16],
    [1.86, 0.17],
    [2.08, 0.13],
    [2.28, 0.04],
    [2.44, -0.09],
    [2.54, -0.24],
    [2.57, -0.36],
    [2.5, -0.43],
    [2.38, -0.42],
    [2.2, -0.34],
    [1.98, -0.32],
    [1.5, -0.34],
  ]);
  const solid = softened(plate(profile, 0.3, 0, 0.03));
  // O perfil nasce em (y, z) e a espessura vira a largura, em x.
  solid.rotateZ(Math.PI / 2).rotateY(Math.PI / 2);
  // Agora: x é a espessura, y é o comprimento e z é a altura.
  if (sideY < 0) solid.rotateZ(Math.PI);
  return solid.translate(sideX * 1.09, 0, 0);
}

export function bezel(): BufferGeometry {
  return turned(
    [
      [1.7, 0],
      [1.93, 0],
      [1.9, 0.07],
      [1.8, 0.16],
      [1.73, 0.17],
      [1.68, 0.1],
    ],
    0.03,
  );
}

export function crown(): BufferGeometry {
  const ridges = 32;
  const outline: Pair[] = [];
  for (let i = 0; i < ridges * 4; i++) {
    const angle = (i / (ridges * 4)) * Math.PI * 2;
    const radius = i % 4 < 2 ? 0.215 : 0.195;
    outline.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  const knurl = plate(shapeOf(outline), 0.2, 2.2, 0.012);
  return merge([
    pin(0.1, 0.14, 0, 0, 2.05),
    knurl,
    turned(
      [
        [0, 2.28],
        [0.17, 2.28],
        [0.16, 2.325],
        [0, 2.335],
      ],
      0.012,
      48,
    ),
  ]).rotateY(Math.PI / 2);
}

export function crystal(): BufferGeometry {
  return turned(
    [
      [0, 0.12],
      [0.7, 0.115],
      [1.3, 0.09],
      [1.68, 0.045],
      [1.7, 0],
      [1.62, 0],
      [1.25, 0.035],
      [0.7, 0.06],
      [0, 0.065],
    ],
    0.05,
    96,
  );
}

const STRAP = { width: 0.9, tip: 0.76, thickness: 0.17, start: 1.86, flat: 0.62 } as const;

/**
 * Raio da curva do pulso. Em tela deitada a pulseira é mais aberta e sai pela borda. Em tela em pé
 * ela dobra antes, para não passar por trás do título.
 */
export const STRAP_BEND = { wide: 3.4, tall: 1.35 } as const;

/** Uma metade da pulseira, do lado de cima da caixa. */
class StrapPath {
  readonly length: number;

  constructor(private readonly bend: number) {
    this.length = STRAP.flat + bend * ((110 * Math.PI) / 180);
  }

  /** Ponto da seção a uma distância do início: `across` na largura e `up` na espessura. */
  at(distance: number, across: number, up: number): [number, number, number] {
    const angle = this.angle(distance);
    const straight = Math.min(distance, STRAP.flat);
    return [
      across,
      STRAP.start + straight + (this.bend + up) * Math.sin(angle),
      -0.13 - this.bend + (this.bend + up) * Math.cos(angle),
    ];
  }

  angle(distance: number): number {
    return Math.max(0, distance - STRAP.flat) / this.bend;
  }

  halfWidth(distance: number): number {
    return STRAP.width + (STRAP.tip - STRAP.width) * (distance / this.length);
  }
}

/** As duas metades. Cada uma tem a face de cima levemente almofadada. */
export function strap(bend: number): BufferGeometry {
  const path = new StrapPath(bend);
  const steps = 56;
  const half = () =>
    loft(
      Array.from({ length: steps + 1 }, (_, step) => {
        const distance = (step / steps) * path.length;
        return strapSection(path.halfWidth(distance)).map(([across, up]) =>
          path.at(distance, across, up),
        );
      }),
    );
  return merge([half(), half().rotateZ(Math.PI)]);
}

function strapSection(width: number): Pair[] {
  const top = 14;
  const h = STRAP.thickness / 2;
  const upper = Array.from({ length: top + 1 }, (_, i): Pair => {
    const u = 1 - (2 * i) / top;
    const x = Math.sign(u) * Math.abs(u) ** 0.7;
    return [x * width, h * (1 - 0.75 * Math.abs(x) ** 5)];
  });
  const lower: Pair[] = [
    [-width, -h * 0.5],
    [-width * 0.96, -h],
    [width * 0.96, -h],
    [width, -h * 0.5],
  ];
  return [...upper, ...lower];
}

/** Costura nas duas bordas de cada metade. */
export function stitches(bend: number): BufferGeometry {
  const path = new StrapPath(bend);
  const pitch = 0.105;
  const start = 0.3;
  const count = Math.floor((path.length - start) / pitch);
  const half = () =>
    Array.from({ length: count }, (_, i) => {
      const distance = start + i * pitch;
      const across = path.halfWidth(distance) - 0.105;
      return [-across, across].map((x) =>
        new BoxGeometry(0.02, 0.066, 0.022)
          .rotateX(-path.angle(distance))
          .translate(...path.at(distance, x, STRAP.thickness / 2 - 0.022)),
      );
    }).flat();
  return merge([...half(), ...half().map((stitch) => stitch.rotateZ(Math.PI))]);
}
