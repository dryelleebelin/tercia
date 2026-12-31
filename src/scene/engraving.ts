/** Onde o número da peça fica gravado na massa do rotor, na cena e na imagem pronta. */
import type { Pose } from "./poses";
import { projector, type ScreenPoint } from "./projection";

/** Raio da linha de base e altura das letras, em unidades da cena. */
export const ENGRAVING = { radius: 1.51, size: 0.21 } as const;
/** Logo atrás da face de trás do rotor, já com o chanfro. */
export const ENGRAVING_Z = -0.494;

export interface Glyph {
  /** Ângulo do meio da letra a partir do ponto mais baixo. Positivo para a direita de quem lê. */
  readonly angle: number;
}

/** Recebe a largura de cada letra, em unidades da cena, e as espalha em volta do ponto mais baixo. */
export function glyphPlacements(widths: readonly number[]): Glyph[] {
  const total = widths.reduce((sum, width) => sum + width, 0);
  let start = -total / 2;
  return widths.map((width) => {
    const angle = (start + width / 2) / ENGRAVING.radius;
    start += width;
    return { angle };
  });
}

/**
 * A linha de base vista na tela, da esquerda para a direita de quem olha de costas. As medidas são
 * em unidades da cena a partir do centro do relógio, com o y para baixo, como no recorte da imagem.
 */
export function engravingArc(pose: Pose): ScreenPoint[] {
  const [width, height] = [1000 * (pose.halfWidth / pose.halfHeight), 1000];
  const project = projector(pose, width, height);
  const center = project(0, 0, 0);
  const unit = height / 2 / pose.halfHeight;
  const steps = 48;
  return Array.from({ length: steps + 1 }, (_, i) => {
    // De costas, a direita da cena fica à esquerda.
    const angle = -(Math.PI * i) / steps;
    const { x, y } = project(
      Math.cos(angle) * ENGRAVING.radius,
      Math.sin(angle) * ENGRAVING.radius,
      ENGRAVING_Z,
    );
    return { x: (x - center.x) / unit, y: (y - center.y) / unit };
  });
}
