import {
  Color,
  DoubleSide,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NoBlending,
  ShadowMaterial,
} from "three";
import type { Dial } from "@/domain/dial/dials";

export type Materials = ReturnType<typeof createMaterials>;

export function createMaterials() {
  return {
    polishedSteel: new MeshPhysicalMaterial({
      color: "#d9dce0",
      metalness: 1,
      roughness: 0.16,
      clearcoat: 0.4,
    }),
    brushedSteel: new MeshStandardMaterial({ color: "#c9ccd1", metalness: 1, roughness: 0.42 }),
    leather: new MeshStandardMaterial({ roughness: 0.75 }),
    thread: new MeshStandardMaterial({ roughness: 0.9 }),
    ink: new MeshStandardMaterial({ metalness: 0.7, roughness: 0.3 }),
    // Sem luz nem mapa de tons: o contraste medido na cor é o que chega à tela.
    seconds: new MeshBasicMaterial({ toneMapped: false }),
    /**
     * O mostrador é um recorte. Ele grava transparência no canvas, e o que se vê é o fundo da
     * própria página: as duas cores são a mesma por construção, inclusive durante a troca. Só a
     * sombra dos ponteiros aparece, em preto translúcido. Para isso, `NoBlending` precisa de cor
     * preta, porque o canvas espera a cor já multiplicada pela transparência.
     */
    dial: new ShadowMaterial({
      color: "#000000",
      opacity: 0.26,
      blending: NoBlending,
      toneMapped: false,
    }),
    crystal: new MeshPhysicalMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: 0,
      roughness: 0,
      clearcoat: 1,
      side: DoubleSide,
      depthWrite: false,
    }),
  };
}

interface Tint {
  readonly color: Color;
  readonly target: Color;
}

/** As partes que acompanham a cor escolhida. */
export function createTints(materials: Materials) {
  const tint = (material: { color: Color }): Tint => ({
    color: material.color,
    target: new Color(),
  });
  const leather = tint(materials.leather);
  const thread = tint(materials.thread);
  const ink = tint(materials.ink);
  const seconds = tint(materials.seconds);
  const all = [leather, thread, ink, seconds];

  return {
    aim(dial: Dial) {
      // A luz ambiente clareia o couro. Escurecer a base devolve a cor da tinta.
      leather.target.set(dial.ink).multiplyScalar(0.7);
      ink.target.set(dial.ink);
      thread.target.set(dial.ink).lerp(new Color(dial.background), 0.45);
      seconds.target.set(dial.seconds);
    },
    /** Aproxima as cores do destino. Devolve se ainda falta caminho. */
    step(amount: number): boolean {
      let moving = false;
      for (const { color, target } of all) {
        color.lerp(target, amount);
        const left =
          Math.abs(color.r - target.r) +
          Math.abs(color.g - target.g) +
          Math.abs(color.b - target.b);
        if (left < 0.002) color.copy(target);
        else moving = true;
      }
      return moving;
    },
  };
}
