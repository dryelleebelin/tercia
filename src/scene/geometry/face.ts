import { Object3D, TorusGeometry, type BufferGeometry, type Matrix4 } from "three";
import { ARBORS } from "@/domain/calibre/calibre";
import { merge, pin, plate, shapeOf, type Pair } from "./shapes";
import { DIAL_RADIUS } from "./case";

/** O submostrador fica em cima do eixo dos segundos. */
const SECONDS = ARBORS.seconds.position;
const SUBDIAL_RADIUS = 0.44;

/** Fundo de aço do mostrador, que aparece quando o relógio está de costas. */
export function dialBack(): BufferGeometry {
  return pin(DIAL_RADIUS - 0.01, 0.03, 0, 0, -0.017, 96);
}

export function dialRings(): BufferGeometry {
  return merge([
    new TorusGeometry(DIAL_RADIUS, 0.018, 12, 128),
    new TorusGeometry(SUBDIAL_RADIUS, 0.01, 8, 80).translate(SECONDS.x, SECONDS.y, 0.002),
  ]);
}

interface Mark {
  readonly angle: number;
  readonly radius: number;
  readonly width: number;
  readonly length: number;
  readonly height: number;
  readonly center?: { readonly x: number; readonly y: number };
}

function matrixOf({ angle, radius, width, length, height, center }: Mark): Matrix4 {
  const object = new Object3D();
  object.position.set(
    (center?.x ?? 0) + Math.sin(angle) * radius,
    (center?.y ?? 0) + Math.cos(angle) * radius,
    height / 2,
  );
  object.rotation.z = -angle;
  object.scale.set(width, length, height);
  object.updateMatrix();
  return object.matrix;
}

const MINUTE = (2 * Math.PI) / 60;

/** Horas com marcador. Às 6 fica o submostrador. */
const HOURS = Array.from({ length: 12 }, (_, i) => i).filter((hour) => hour !== 6);

function hourMark(hour: number) {
  const quarter = hour % 3 === 0;
  return { angle: hour * 5 * MINUTE, radius: quarter ? 1.4 : 1.46, length: quarter ? 0.4 : 0.28 };
}

/** Bastões aplicados das horas, em aço. */
export function hourFrames(): Matrix4[] {
  return HOURS.map((hour) => matrixOf({ ...hourMark(hour), width: 0.082, height: 0.05 }));
}

/**
 * Tudo o que é impresso ou embutido na cor da tinta: a face dos bastões, que lhes dá contraste
 * sobre o esmalte, e os traços dos minutos e dos segundos.
 */
export function inkMarks(): Matrix4[] {
  const faces = HOURS.map((hour) => {
    const mark = hourMark(hour);
    return matrixOf({ ...mark, length: mark.length - 0.034, width: 0.05, height: 0.057 });
  });
  const minutes = Array.from({ length: 60 }, (_, i) => i)
    .filter((i) => i % 5 !== 0)
    .map((i) =>
      matrixOf({ angle: i * MINUTE, radius: 1.6, width: 0.014, length: 0.075, height: 0.006 }),
    );
  const seconds = Array.from({ length: 12 }, (_, i) =>
    matrixOf({
      angle: i * 5 * MINUTE,
      radius: 0.38,
      width: i % 3 === 0 ? 0.018 : 0.011,
      length: i % 3 === 0 ? 0.08 : 0.055,
      height: 0.006,
      center: SECONDS,
    }),
  );
  return [...faces, ...minutes, ...seconds];
}

/** Ponteiro que aponta para o 12 em repouso, com o furo do eixo na origem. */
export function hand(
  length: number,
  width: number,
  hub: number,
  thickness: number,
): BufferGeometry {
  const tail = length * 0.16;
  const outline: Pair[] = [
    [-width * 0.75, -tail],
    [width * 0.75, -tail],
    [width, length * 0.62],
    [0, length],
    [-width, length * 0.62],
  ];
  return merge([
    plate(shapeOf(outline), thickness, 0, 0.007),
    plate(shapeOf(circle(hub)), thickness, 0, 0.007),
  ]);
}

function circle(radius: number, points = 40): Pair[] {
  return Array.from({ length: points }, (_, i): Pair => {
    const angle = (i / points) * Math.PI * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}
